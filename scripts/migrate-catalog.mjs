import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { catalogDocuments, migrationPlan, encodeFirestore, decodeFirestore } from "../src/lib/catalog-migration.js";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const args = new Set(process.argv.slice(2));
if ([...args].some((arg) => !["--apply", "--dry-run"].includes(arg))) throw new Error("Opciones: --dry-run (predeterminado), --apply (solo emulador)");
if (args.has("--apply") && args.has("--dry-run")) throw new Error("Elegí un solo modo");
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (args.has("--apply") && !host) throw new Error("--apply requiere FIRESTORE_EMULATOR_HOST");
if (host && !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host)) throw new Error("El emulador debe estar en loopback");
const project = process.env.GCLOUD_PROJECT || "demo-cristal-catalog";
if (args.has("--apply") && !project.startsWith("demo-")) throw new Error("--apply solo admite proyectos demo-");
const base = host ? `http://${host}/v1/projects/${project}/databases/(default)/documents` : null;
const emulatorHeaders = { authorization: "Bearer owner" };
const rawBackupPath = resolve(".local", "catalog-migration", "live-backup-readonly.json");
let rawBackup = [];
try { rawBackup = JSON.parse(await readFile(rawBackupPath, "utf8")); }
catch (error) { if (args.has("--apply")) throw new Error(`Falta respaldo raw de solo lectura: ${rawBackupPath}. Ejecutá audit-live-catalog.mjs primero.`); }
const source = catalogDocuments(snapshot, new Date().toISOString(), rawBackup);
if (rawBackup.length && rawBackup.length !== source.length) throw new Error("Respaldo raw y snapshot tienen cantidades distintas");

async function readExisting() {
  if (!base) return [];
  const documents = [];
  let token = "";
  do {
    const url = `${base}/services?pageSize=100${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`;
    const response = await fetch(url, { headers: emulatorHeaders });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`Lectura del emulador: HTTP ${response.status}`);
    const body = await response.json();
    documents.push(...(body.documents || []).map((item) => ({ id: item.name.split("/").at(-1), data: Object.fromEntries(Object.entries(item.fields || {}).map(([key, value]) => [key, decodeFirestore(value)])) })));
    token = body.nextPageToken || "";
  } while (token);
  return documents;
}

const existing = await readExisting();
const plan = migrationPlan(source, existing);
const reportDir = resolve(".local", "catalog-migration");
await mkdir(reportDir, { recursive: true });
await writeFile(resolve(reportDir, "backup-before.json"), `${JSON.stringify(existing, null, 2)}\n`);
await writeFile(resolve(reportDir, "parity.json"), `${JSON.stringify(plan, null, 2)}\n`);
if (args.has("--apply")) {
  if (plan.conflicts.length || plan.extra.length) throw new Error("Conflictos o documentos ajenos detectados; revisar parity.json. Sin escrituras.");
  for (const id of plan.create) {
    const data = source.find((item) => item.id === id).data;
    const response = await fetch(`${base}/services/${encodeURIComponent(id)}?currentDocument.exists=false`, {
      method: "PATCH", headers: { "content-type": "application/json", ...emulatorHeaders },
      body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeFirestore(value)])) })
    });
    if (!response.ok) throw new Error(`Escritura ${id}: HTTP ${response.status}; revisar respaldo y reejecutar`);
  }
  for (const { id, data } of source) {
    const pathUrl = `${base}/servicePaths/${encodeURIComponent(`${data.category}_${data.slug}`)}`;
    const current = await fetch(pathUrl, { headers: emulatorHeaders });
    if (current.ok) {
      const body = await current.json();
      if (body.fields?.id?.stringValue !== id) throw new Error(`URL ocupada por otro ID: ${data.category}/${data.slug}`);
      continue;
    }
    if (current.status !== 404) throw new Error(`Reserva de URL: HTTP ${current.status}`);
    const created = await fetch(`${pathUrl}?currentDocument.exists=false`, { method: "PATCH", headers: { "content-type": "application/json", ...emulatorHeaders }, body: JSON.stringify({ fields: { id: { stringValue: id } } }) });
    if (!created.ok) throw new Error(`Reserva de URL ${id}: HTTP ${created.status}`);
  }
  for (const { id, data } of source) {
    const historyUrl = `${base}/serviceHistory/${encodeURIComponent(id)}/versions/1`;
    const current = await fetch(historyUrl, { headers: emulatorHeaders });
    if (current.ok) continue;
    if (current.status !== 404) throw new Error(`Historial inicial: HTTP ${current.status}`);
    const now = new Date().toISOString();
    const history = { content: data, actor: "migration", action: "migration", at: now };
    const created = await fetch(`${historyUrl}?currentDocument.exists=false`, { method: "PATCH", headers: { "content-type": "application/json", ...emulatorHeaders }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(history).map(([key, value]) => [key, encodeFirestore(value)])) }) });
    if (!created.ok) throw new Error(`Historial inicial ${id}: HTTP ${created.status}`);
  }
  const finalPlan = migrationPlan(source, await readExisting());
  await writeFile(resolve(reportDir, "parity-after.json"), `${JSON.stringify(finalPlan, null, 2)}\n`);
  if (finalPlan.create.length || finalPlan.conflicts.length) throw new Error("Paridad del emulador falló");
  console.log(`Emulador: ${finalPlan.identical.length}/${source.length} servicios en paridad`);
} else console.log(`Dry-run: ${JSON.stringify(plan)}. Informes: ${reportDir}`);
