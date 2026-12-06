import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc } from "firebase/firestore";
import { restoreVersion, publishDraft } from "../admin/catalog-cms.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host || "") || process.env.GCLOUD_PROJECT !== "demo-cristal-catalog") throw new Error("Restauración QA solo en emulador demo local");
const [hostname, port] = host.split(":");
const env = await initializeTestEnvironment({ projectId: "demo-cristal-catalog", firestore: { host: hostname, port: Number(port), rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") } });
const id = "luw1YNCIyzJLXRfQTPb7";
try {
  const db = env.authenticatedContext("qa-admin3-restore", { admin: true }).firestore();
  const before = (await getDoc(doc(db, "services", id))).data();
  assert.equal(before.price, 7777);
  await restoreVersion(db, id, 1, "qa-admin3-restore");
  const stillPublic = (await getDoc(doc(db, "services", id))).data();
  assert.equal(stillPublic.price, 7777, "Restaurar genera borrador sin tocar lo publicado");
  assert.ok((await getDoc(doc(db, "serviceDrafts", id))).exists());
  await publishDraft(db, id, "qa-admin3-restore");
  const restored = (await getDoc(doc(db, "services", id))).data();
  assert.equal(restored.price, 4500);
  assert.equal(restored.version, before.version + 1);
  assert.equal((await getDoc(doc(db, "serviceDrafts", id))).exists(), false);
  console.log(`Restauración QA: versión 1 como borrador, versión ${restored.version} publicada, precio original recuperado`);
} finally { await env.cleanup(); }
