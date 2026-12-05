import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, deleteDoc, where } from "firebase/firestore";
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
  await assertSucceeds(setDoc(service, data.data));
  await assertSucceeds(getDoc(doc(visitor, "services", data.id)));
  await assertSucceeds(getDocs(query(collection(visitor, "services"), where("active", "==", true))));
  await assertFails(getDocs(collection(visitor, "services")));
  await assertFails(updateDoc(doc(visitor, "services", data.id), { price: 1 }));
  await assertFails(updateDoc(doc(user, "services", data.id), { price: 1 }));
  await assertFails(deleteDoc(service));
  await assertFails(updateDoc(service, { slug: "otra-url", version: 2 }));
  await assertFails(updateDoc(service, { price: -1, version: 2 }));
  await assertSucceeds(updateDoc(service, { price: data.data.price + 1, version: 2 }));

  const draft = doc(admin, "serviceDrafts", data.id);
  await assertSucceeds(setDoc(draft, { content: { ...data.data, price: 1 }, baseVersion: 2 }));
  await assertFails(getDoc(doc(visitor, "serviceDrafts", data.id)));
  await assertFails(getDoc(doc(user, "serviceDrafts", data.id)));
  await assertFails(getDocs(collection(visitor, "serviceDrafts")));
  await assertFails(setDoc(doc(visitor, "serviceDrafts", "bad"), { content: data.data }));
  await assertSucceeds(setDoc(doc(admin, "serviceHistory", data.id, "versions", "2"), { content: data.data }));
  await assertFails(getDoc(doc(visitor, "serviceHistory", data.id, "versions", "2")));
  await assertFails(updateDoc(doc(admin, "serviceHistory", data.id, "versions", "2"), { action: "rewrite" }));

  await assertSucceeds(updateDoc(service, { active: false, status: "unpublished", version: 3 }));
  await assertFails(getDoc(doc(visitor, "services", data.id)));
  assert.equal((await getDocs(query(collection(visitor, "services"), where("active", "==", true)))).empty, true);
  console.log("Security Rules: visitantes sin escrituras ni borradores, admin con versión y URL inmutables");
} finally {
  await env.cleanup();
}
