import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { buildPeriod } from "./weekly-analytics-report.mjs";
import { makeSnapshot, snapshotRanges } from "./analytics-snapshot.mjs";

if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" || process.env.GCLOUD_PROJECT !== "demo-cristal-catalog") throw new Error("Solo se permite el emulador Firestore demo en loopback.");
const now = new Date();
const db = getFirestore(initializeApp({ projectId: "demo-cristal-catalog" }));
const current = (visitors) => buildPeriod({ visitors, visits: visitors + 4, pageviews: visitors + 12 }, { events: [{ x: "wa_outbound", y: 3 }, { x: "wa_direct_outbound", y: 1 }, { x: "wa_guided_outbound", y: 2 }], referrers: [{ x: "instagram.com", y: 5 }], pages: [{ x: "/tarot/", y: 6 }], devices: [{ x: "mobile", y: 7 }], campaigns: [{ utm: "demo", views: 4 }] });
const previous = current(4);
for (const [id, range] of Object.entries(snapshotRanges(now))) {
  const snapshot = makeSnapshot(id, range, current(id === "days7" ? 17 : id === "today" ? 3 : 42), previous,
    { pageviews: [{ x: new Date(range.current.start).toISOString(), y: 8 }], sessions: [{ x: new Date(range.current.start).toISOString(), y: 5 }] },
    [{ t: new Date(range.current.start).toISOString(), x: "wa_outbound", y: 3 }], now);
  await db.collection("analyticsSnapshots").doc(id).set(snapshot);
}
await db.collection("analyticsSnapshots").doc("_status").set({ state: "available", intervalMinutes: 60, lastAttemptAt: now.toISOString(), lastSuccessAt: now.toISOString() });
console.log("Tres snapshots sintéticos y estado cargados exclusivamente en el emulador.");
