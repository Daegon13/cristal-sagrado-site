import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { initializeApp as initializeAdminApp, deleteApp as deleteAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { connectAnalyticsWriter, ANALYTICS_WRITER_UID } from "../scripts/analytics-firestore-writer.mjs";
import { makeSnapshot, snapshotRanges } from "../scripts/analytics-snapshot.mjs";
import { buildPeriod } from "../scripts/weekly-analytics-report.mjs";

if (!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || "")) throw new Error("Se requiere emulador loopback.");
if (!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST || "")) throw new Error("Se requiere emulador Auth loopback.");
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
  const writerWithoutClaim = env.authenticatedContext(ANALYTICS_WRITER_UID).firestore();
  const writerWithWrongUid = env.authenticatedContext("other-writer", { analyticsWriter: true }).firestore();
  const writerWithAdminClaim = env.authenticatedContext(ANALYTICS_WRITER_UID, { analyticsWriter: true, admin: true }).firestore();
  for (const db of [writerWithoutClaim, writerWithWrongUid, writerWithAdminClaim]) {
    await assertFails(setDoc(doc(db, "analyticsSnapshots", "_status"), { state: "updating", intervalMinutes: 180, lastAttemptAt: new Date().toISOString() }));
  }
  const adminApp = initializeAdminApp({ projectId: "demo-cristal-analytics-security" }, "analytics-security-test");
  const auth = getAdminAuth(adminApp);
  const password = "emulator-only-Strong-Passphrase-2026!";
  const email = "analytics-writer@example.invalid";
  await auth.createUser({ uid: ANALYTICS_WRITER_UID, email, password });
  await auth.setCustomUserClaims(ANALYTICS_WRITER_UID, { analyticsWriter: true });
  const writer = await connectAnalyticsWriter({
    email, password,
    config: { apiKey: "demo-key", authDomain: "demo-cristal-analytics-security.firebaseapp.com", projectId: "demo-cristal-analytics-security" },
  });
  try {
    assert.equal(await writer.readStatus(), null);
    const at = new Date("2026-12-07T15:00:00.000Z");
    const period = buildPeriod({ visitors: 5, visits: 6, pageviews: 8 }, { events: [{ x: "wa_outbound", y: 2 }] });
    const valid = makeSnapshot("today", snapshotRanges(at).today, period, period, { pageviews: [], sessions: [] }, [], at);
    await writer.writeStatus({ state: "updating", intervalMinutes: 180, lastAttemptAt: at.toISOString() });
    assert.equal((await writer.readStatus()).state, "updating");
    for (const id of ["today", "days7", "days30"]) {
      const snapshot = makeSnapshot(id, snapshotRanges(at)[id], period, period, { pageviews: [], sessions: [] }, [], at);
      await writer.writeSnapshot(id, snapshot);
    }
    await writer.writeStatus({ state: "available", lastAttemptAt: at.toISOString(), lastSuccessAt: at.toISOString() });
    assert.equal((await writer.readStatus()).state, "available");
    await assertFails(writer.writeSnapshot("other", valid));
    await assertFails(writer.writeSnapshot("days7", { ...valid, period: "days7", totals: { visitors: "bad" } }));
    await assertFails(writer.writeSnapshot("today", { ...valid, schemaVersion: 2 }));
    await assertFails(writer.writeSnapshot("today", { ...valid, series: "bad" }));
    const writerDb = env.authenticatedContext(ANALYTICS_WRITER_UID, { analyticsWriter: true }).firestore();
    await assertFails(getDoc(doc(writerDb, "analyticsSnapshots", "today")));
    await assertFails(getDocs(collection(writerDb, "analyticsSnapshots")));
    await assertFails(deleteDoc(doc(writerDb, "analyticsSnapshots", "today")));
    await assertFails(setDoc(doc(writerDb, "services/sample"), { active: false }));
    await assertFails(setDoc(doc(writerDb, "settings/sample"), { changed: true }));
    await assertFails(setDoc(doc(writerDb, "servicePaths/sample"), { id: "other" }));
    await assertFails(getDoc(doc(writerDb, "serviceDrafts/sample")));
    await assertFails(getDoc(doc(writerDb, "serviceHistory/sample/versions/1")));
  } finally {
    await writer.close();
  }
  await auth.updateUser(ANALYTICS_WRITER_UID, { disabled: true });
  await assert.rejects(connectAnalyticsWriter({
    email, password,
    config: { apiKey: "demo-key", authDomain: "demo-cristal-analytics-security.firebaseapp.com", projectId: "demo-cristal-analytics-security" },
  }));
  await deleteAdminApp(adminApp);
  console.log("Analytics Rules: lectura admin por ID, sin listados ni escrituras cliente");
} finally {
  await env.cleanup();
}
