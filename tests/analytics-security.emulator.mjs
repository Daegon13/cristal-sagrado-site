import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc } from "firebase/firestore";

if (!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || "")) throw new Error("Se requiere emulador loopback.");
const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
const env = await initializeTestEnvironment({ projectId: "demo-cristal-analytics-security", firestore: { host, port: Number(port), rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") } });
try {
  const path = "analyticsSnapshots/days7";
  await env.withSecurityRulesDisabled(async (context) => setDoc(doc(context.firestore(), path), { schemaVersion: 1, totals: { visitors: 5 } }));
  const anonymous = env.unauthenticatedContext().firestore();
  const regular = env.authenticatedContext("regular").firestore();
  const admin = env.authenticatedContext("editor", { admin: true }).firestore();
  await assertFails(getDoc(doc(anonymous, path)));
  await assertFails(getDoc(doc(regular, path)));
  await assertSucceeds(getDoc(doc(admin, path)));
  await assertFails(getDocs(collection(admin, "analyticsSnapshots")));
  await assertFails(getDoc(doc(admin, "analyticsSnapshots", "unknown")));
  for (const db of [anonymous, regular, admin]) {
    await assertFails(setDoc(doc(db, path), { totals: { visitors: 6 } }));
    await assertFails(updateDoc(doc(db, path), { status: "changed" }));
    await assertFails(deleteDoc(doc(db, path)));
  }
  assert.equal((await getDoc(doc(admin, path))).data().totals.visitors, 5);
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "services/sample"), { active: true });
    await setDoc(doc(db, "serviceDrafts/sample"), { status: "draft" });
    await setDoc(doc(db, "serviceHistory/sample/versions/1"), { action: "published" });
  });
  await assertSucceeds(getDoc(doc(anonymous, "services/sample")));
  await assertSucceeds(getDoc(doc(regular, "services/sample")));
  await assertFails(getDoc(doc(anonymous, "serviceDrafts/sample")));
  await assertFails(getDoc(doc(regular, "serviceDrafts/sample")));
  await assertSucceeds(getDoc(doc(admin, "serviceDrafts/sample")));
  await assertFails(getDoc(doc(anonymous, "serviceHistory/sample/versions/1")));
  await assertFails(getDoc(doc(regular, "serviceHistory/sample/versions/1")));
  await assertSucceeds(getDoc(doc(admin, "serviceHistory/sample/versions/1")));
  console.log("Analytics Rules: lectura admin por ID, sin listados ni escrituras cliente");
} finally {
  await env.cleanup();
}
