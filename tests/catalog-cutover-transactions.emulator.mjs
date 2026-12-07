import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { catalogDocuments } from "../src/lib/catalog-migration.js";
import { matchesMigratedCatalog, equal } from "../scripts/catalog-cutover-state.mjs";
import { applyCatalogTransaction, rollbackCatalogTransaction } from "../scripts/catalog-cutover-transactions.mjs";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const project = "demo-cutover-transaction";
if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host || "")) throw new Error("Ensayo solo en emulador local");
const approved = JSON.parse(await readFile(new URL("../docs/ADMIN_3_APPROVED_CATALOG.json", import.meta.url), "utf8"));
const legacy = approved.services.map((service) => ({ id: service.id, data: {
  active: true, category: service.category, description: "Texto legacy de prueba", duration: null,
  name: service.name, price: service.price, updatedAt: service.updatedAt
} }));
const source = catalogDocuments({ version: 1, services: approved.services }, undefined, legacy);
assert.equal(source.length, 52);
const root = `http://${host}/emulator/v1/projects/${project}/databases/(default)/documents`;
const clear = async () => { const response = await fetch(root, { method: "DELETE" }); assert.equal(response.status, 200); };
const app = initializeApp({ projectId: project });
const db = getFirestore(app);
const capture = (snap) => ({ id: snap.id, exists: snap.exists, updateTime: snap.exists ? `${snap.updateTime.seconds}.${snap.updateTime.nanoseconds}` : null, data: snap.exists ? JSON.parse(JSON.stringify(snap.data())) : null });
const captureAll = async () => {
  const services = (await db.collection("services").get()).docs.map(capture);
  const paths = (await db.collection("servicePaths").get()).docs.map(capture);
  const drafts = (await db.collection("serviceDrafts").get()).docs.map(capture);
  const history = [];
  for (const item of services) for (const version of (await db.collection("serviceHistory").doc(item.id).collection("versions").get()).docs) history.push({ parentId: item.id, ...capture(version) });
  return { services, paths, drafts, history };
};
try {
  await clear();
  const batch = db.batch();
  for (const { id, data } of legacy) batch.set(db.collection("services").doc(id), data);
  await batch.commit();
  const before = await captureAll();
  const plan = { source, before, createdAt: new Date().toISOString() };
  await applyCatalogTransaction(db, plan);
  const after = await captureAll();
  assert.equal(matchesMigratedCatalog(after, source, before, plan.createdAt), true, "52 servicios, rutas e historiales migrados");
  await assert.rejects(applyCatalogTransaction(db, plan), /Conflicto concurrente/, "un segundo apply no reescribe datos");
  await rollbackCatalogTransaction(db, { after }, { before });
  const restored = await captureAll();
  assert.equal(restored.services.length, 52);
  assert.equal(restored.paths.length, 0);
  assert.equal(restored.history.length, 0);
  assert.equal(restored.drafts.length, 0);
  for (const { id, data } of legacy) assert.equal(equal(restored.services.find((item) => item.id === id)?.data, data), true, `rollback ${id}`);

  const beforeAgain = await captureAll();
  const planAgain = { source, before: beforeAgain, createdAt: new Date().toISOString() };
  await applyCatalogTransaction(db, planAgain);
  const afterAgain = await captureAll();
  await db.collection("services").doc(source[0].id).update({ price: 9999 });
  await assert.rejects(rollbackCatalogTransaction(db, { after: afterAgain }, { before: beforeAgain }), /Conflicto concurrente/, "no se revierte sobre una edición posterior");
  assert.equal((await db.collection("services").doc(source[0].id).get()).data().price, 9999);
  console.log("Transacción CMS: 52 apply, segunda aplicación rechazada, rollback 52/52, edición posterior protegida");
} finally {
  await clear();
  await deleteApp(app);
}
