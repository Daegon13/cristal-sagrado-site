import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { catalogDocuments } from "../src/lib/catalog-migration.js";
import { saveDraft, publishDraft, changePublication, restoreVersion, loadDraft, listHistory } from "../admin/catalog-cms.js";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Este test requiere FIRESTORE_EMULATOR_HOST");
const [host, portText] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) throw new Error("Emulador fuera de loopback");
const env = await initializeTestEnvironment({
  projectId: "demo-cristal-cms",
  firestore: { host, port: Number(portText), rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") }
});
try {
  await env.clearFirestore();
  const initial = catalogDocuments(snapshot)[0];
  const admin = env.authenticatedContext("editor", { admin: true }).firestore();
  const visitor = env.unauthenticatedContext().firestore();
  const ref = doc(admin, "services", initial.id);
  await env.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    await setDoc(doc(seed, "services", initial.id), initial.data);
    await setDoc(doc(seed, "servicePaths", `${initial.data.category}_${initial.data.slug}`), { id: initial.id });
    await setDoc(doc(seed, "serviceHistory", initial.id, "versions", "1"), { content: initial.data, action: "migration", actor: "migration", at: new Date().toISOString() });
  });

  const changed = { ...initial.data, price: initial.data.price + 100, descriptionShort: "Nueva descripción publicada" };
  await saveDraft(admin, initial.id, changed);
  assert.equal((await getDoc(doc(visitor, "services", initial.id))).data().price, initial.data.price);
  assert.equal((await loadDraft(admin, initial.id)).content.price, changed.price);
  await publishDraft(admin, initial.id, "editor");
  assert.equal((await getDoc(doc(visitor, "services", initial.id))).data().price, changed.price);
  assert.equal((await getDoc(doc(visitor, "services", initial.id))).data().descriptionShort, changed.descriptionShort);
  assert.equal((await loadDraft(admin, initial.id)), null);
  await assert.rejects(saveDraft(admin, initial.id, changed, { expectedVersion: 1 }), /cambió mientras editabas/);

  const stale = await saveDraft(admin, initial.id, { ...changed, price: changed.price + 100 });
  assert.equal(stale.baseVersion, 2);
  await changePublication(admin, initial.id, "unpublished", "editor");
  await assert.rejects(publishDraft(admin, initial.id, "editor"), /Otro cambio/);
  assert.equal((await getDocs(query(collection(visitor, "services"), where("active", "==", true)))).empty, true);

  await restoreVersion(admin, initial.id, 1, "editor");
  assert.equal((await loadDraft(admin, initial.id)).baseVersion, 3);
  await publishDraft(admin, initial.id, "editor");
  assert.equal((await getDoc(doc(visitor, "services", initial.id))).data().price, initial.data.price);
  assert.equal((await listHistory(admin, initial.id)).length, 4);

  const newId = "new-service";
  const next = { ...initial.data, id: newId, name: "Trabajo nuevo", slug: "trabajo-nuevo", descriptionShort: "Texto corto", descriptionLong: "Texto largo", version: 0 };
  await saveDraft(admin, newId, next);
  await publishDraft(admin, newId, "editor");
  assert.equal((await getDoc(doc(visitor, "services", newId))).data().slug, "trabajo-nuevo");
  await saveDraft(admin, "another-service", { ...next, id: "another-service" });
  await assert.rejects(publishDraft(admin, "another-service", "editor"), /URL ya pertenece/);
  console.log("CMS emulado: borrador, precio, descripción, publicación, conflicto, despublicación, restauración y creación OK");
} finally {
  await env.cleanup();
}
