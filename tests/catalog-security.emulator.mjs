import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, deleteDoc, where, writeBatch } from "firebase/firestore";
import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { catalogDocuments } from "../src/lib/catalog-migration.js";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Este test requiere FIRESTORE_EMULATOR_HOST");
const [host, portText] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) throw new Error("Emulador fuera de loopback");
const env = await initializeTestEnvironment({
  projectId: "demo-cristal-security",
  firestore: { host, port: Number(portText), rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") }
});
try {
  await env.clearFirestore();
  const data = catalogDocuments(snapshot)[0];
  const visitor = env.unauthenticatedContext().firestore();
  const user = env.authenticatedContext("regular", { email: "admin@example.com" }).firestore();
  const admin = env.authenticatedContext("editor", { admin: true }).firestore();
  const service = doc(admin, "services", data.id);

  await assertFails(setDoc(doc(visitor, "services", "bad"), data.data));
  await assertFails(setDoc(doc(user, "services", data.id), data.data));
  await assertFails(setDoc(service, data.data));
  const create = writeBatch(admin);
  create.set(service, data.data);
  create.set(doc(admin, "serviceHistory", data.id, "versions", "1"), { content: data.data, actor: "editor", action: "publish", at: new Date().toISOString() });
  await assertSucceeds(create.commit());
  await assertSucceeds(getDoc(doc(visitor, "services", data.id)));
  await assertSucceeds(getDocs(query(collection(visitor, "services"), where("active", "==", true))));
  await assertFails(getDocs(collection(visitor, "services")));
  await assertFails(updateDoc(doc(visitor, "services", data.id), { price: 1 }));
  await assertFails(updateDoc(doc(user, "services", data.id), { price: 1 }));
  await assertFails(deleteDoc(service));
  await assertFails(updateDoc(service, { slug: "otra-url", version: 2 }));
  await assertFails(updateDoc(service, { price: -1, version: 2 }));
  await assertFails(updateDoc(service, { price: data.data.price + 1, version: 2 }));
  const changed = { ...data.data, price: data.data.price + 1, version: 2 };
  const edit = writeBatch(admin);
  edit.set(service, changed);
  edit.set(doc(admin, "serviceHistory", data.id, "versions", "2"), { content: changed, actor: "editor", action: "publish", at: new Date().toISOString() });
  await assertSucceeds(edit.commit());

  const draft = doc(admin, "serviceDrafts", data.id);
  await assertSucceeds(setDoc(draft, { content: { ...data.data, price: 1 }, baseVersion: 2 }));
  await assertFails(getDoc(doc(visitor, "serviceDrafts", data.id)));
  await assertFails(getDoc(doc(user, "serviceDrafts", data.id)));
  await assertFails(getDocs(collection(visitor, "serviceDrafts")));
  await assertFails(setDoc(doc(visitor, "serviceDrafts", "bad"), { content: data.data }));
  await assertFails(setDoc(doc(admin, "serviceHistory", data.id, "versions", "3"), { content: data.data }));
  await assertFails(getDoc(doc(visitor, "serviceHistory", data.id, "versions", "2")));
  await assertFails(updateDoc(doc(admin, "serviceHistory", data.id, "versions", "2"), { action: "rewrite" }));

  const hidden = { ...changed, active: false, status: "unpublished", version: 3 };
  const unpublish = writeBatch(admin);
  unpublish.set(service, hidden);
  unpublish.set(doc(admin, "serviceHistory", data.id, "versions", "3"), { content: hidden, actor: "editor", action: "unpublished", at: new Date().toISOString() });
  await assertSucceeds(unpublish.commit());
  await assertFails(getDoc(doc(visitor, "services", data.id)));
  assert.equal((await getDocs(query(collection(visitor, "services"), where("active", "==", true)))).empty, true);
  console.log("Security Rules: visitantes sin escrituras ni borradores, admin con versión y URL inmutables");
} finally {
  await env.cleanup();
}
