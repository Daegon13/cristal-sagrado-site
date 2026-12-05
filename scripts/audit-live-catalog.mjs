import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { firebaseConfig } from "../admin/config.js";
import { decodeFirestore } from "../src/lib/catalog-migration.js";
import { getPublicServices } from "../src/lib/public-services.js";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

if (process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Este comando es solo una auditoría de lectura del origen actual");
const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/(default)/documents:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
const raw = [];
let startAt;
do {
  const structuredQuery = {
    from: [{ collectionId: "services" }],
    where: { fieldFilter: { field: { fieldPath: "active" }, op: "EQUAL", value: { booleanValue: true } } },
    orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }], limit: 100
  };
  if (startAt) structuredQuery.startAt = { values: [{ referenceValue: startAt }], before: false };
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ structuredQuery }), signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Firestore HTTP ${response.status}`);
  const rows = await response.json();
  const batch = rows.filter((row) => row.document).map(({ document }) => ({ id: document.name.split("/").at(-1), data: Object.fromEntries(Object.entries(document.fields || {}).map(([key, value]) => [key, decodeFirestore(value)])) }));
  raw.push(...batch);
  startAt = batch.length === 100 ? rows.filter((row) => row.document).at(-1).document.name : undefined;
} while (startAt);

const approved = getPublicServices(snapshot);
const byId = new Map(raw.map((item) => [item.id, item.data]));
const mismatches = [];
for (const service of approved) {
  const live = byId.get(service.id);
  if (!live) { mismatches.push({ id: service.id, field: "missing" }); continue; }
  for (const field of ["name", "category", "slug", "price", "order", "descriptionShort", "descriptionLong", "idealFor", "benefits", "intent", "notFor"]) {
    if (JSON.stringify(service[field]) !== JSON.stringify(live[field])) mismatches.push({ id: service.id, field });
  }
}
const report = {
  snapshotCount: approved.length,
  liveCount: raw.length,
  extraIds: raw.filter((item) => !approved.some((service) => service.id === item.id)).map((item) => item.id),
  mismatches,
  fieldCounts: Object.fromEntries([...new Set(raw.flatMap((item) => Object.keys(item.data)))].sort().map((field) => [field, raw.filter((item) => field in item.data).length]))
};
const dir = resolve(".local", "catalog-migration");
await mkdir(dir, { recursive: true });
await writeFile(resolve(dir, "live-backup-readonly.json"), `${JSON.stringify(raw, null, 2)}\n`);
await writeFile(resolve(dir, "live-audit.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(`Auditoría de solo lectura: ${raw.length} documentos; ${mismatches.length} diferencias; informe en ${dir}`);
