import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { catalogDocuments, reconciliationPlan, encodeFirestore, decodeFirestore } from "../src/lib/catalog-migration.js";
import { prepareApprovedCopy } from "./prepare-approved-copy.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const args = new Set(process.argv.slice(2));
if ([...args].some((arg) => !["--apply", "--dry-run"].includes(arg)) || (args.has("--apply") && args.has("--dry-run"))) throw new Error("Opciones: --dry-run o --apply (solo emulador)");
const apply = args.has("--apply");
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (apply && !host) throw new Error("--apply requiere FIRESTORE_EMULATOR_HOST");
if (host && !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host)) throw new Error("El emulador debe estar en loopback");
const project = process.env.GCLOUD_PROJECT || "demo-cristal-catalog";
if (apply && !project.startsWith("demo-")) throw new Error("--apply solo admite proyectos demo-");
const origin = host ? `http://${host}/v1/projects/${project}/databases/(default)/documents` : null;
const headers = { authorization: "Bearer owner", "content-type": "application/json" };
const reportDir = resolve(".local", "catalog-migration");
const legacyPath = resolve(reportDir, "live-backup-readonly.json");
const legacy = JSON.parse(await readFile(legacyPath, "utf8"));
if (!Array.isArray(legacy) || legacy.length !== 52) throw new Error("Se requiere respaldo privado completo de 52 servicios");
if (snapshot.version !== 1) throw new Error("La reconciliación inicial exige la snapshot aprobada v1");
await prepareApprovedCopy();
const source = catalogDocuments(snapshot, undefined, legacy);
if (source.length !== legacy.length) throw new Error("Respaldo y origen tienen cantidades diferentes");
const root = `projects/${project}/databases/(default)/documents`;

async function list(collection) {
  if (!origin) return collection === "services" ? legacy.map(({ id, data }) => ({ id, data })) : [];
  const found = [];
  let token = "";
  do {
    const response = await fetch(`${origin}/${collection}?pageSize=100${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`, { headers });
    if (!response.ok) throw new Error(`Lectura ${collection}: HTTP ${response.status}`);
    const body = await response.json();
    found.push(...(body.documents || []).map((item) => ({ id: item.name.split("/").at(-1), updateTime: item.updateTime, data: Object.fromEntries(Object.entries(item.fields || {}).map(([key, value]) => [key, decodeFirestore(value)])) })));
    token = body.nextPageToken || "";
  } while (token);
  return found;
}
async function saveReport(name, data) { await writeFile(resolve(reportDir, name), `${JSON.stringify(data, null, 2)}\n`, "utf8"); }
await mkdir(reportDir, { recursive: true });
const existing = await list("services");
const paths = await list("servicePaths");
const plan = reconciliationPlan(source, existing, legacy);
const pathById = new Map(paths.map(({ id, data }) => [id, data]));
for (const { id, data } of source) {
  const path = `${data.category}_${data.slug}`;
  const reserved = pathById.get(path);
  if (reserved && reserved.id !== id) plan.services.find((item) => item.id === id).conflicts.push(`URL ocupada: ${path}`);
}
for (const item of plan.services) if (item.conflicts.length) item.action = "conflict";
plan.counts = Object.fromEntries(["create", "update", "identical", "conflict"].map((action) => [action, plan.services.filter((item) => item.action === action).length]));
const histories = origin ? Object.fromEntries(await Promise.all(source.map(async ({ id }) => [id, await readHistory(id)]))) : {};
const backup = { project, capturedAt: new Date().toISOString(), services: existing, paths, histories, legacy };
await saveReport("backup-before.json", backup);
if (origin && plan.counts.update === source.length && !plan.counts.conflict) {
  try { await writeFile(resolve(reportDir, "backup-initial.json"), `${JSON.stringify(backup, null, 2)}\n`, { encoding: "utf8", flag: "wx" }); }
  catch (error) {
    if (error.code !== "EEXIST") throw error;
    const first = JSON.parse(await readFile(resolve(reportDir, "backup-initial.json"), "utf8"));
    if (first.project !== project || first.services.length !== existing.length || existing.some(({ id, data }) => JSON.stringify(first.services.find((item) => item.id === id)?.data) !== JSON.stringify(data))) throw new Error("Respaldo inicial anterior no coincide; no se sobrescribe. Revisar antes de aplicar.");
  }
}
await saveReport("reconciliation.json", plan);
if (plan.extra.length || plan.counts.conflict) throw new Error(`Conflictos: ${plan.counts.conflict}; extras: ${plan.extra.length}. Revisar reconciliation.json. Sin escrituras.`);

function write(name, data, precondition) {
  return { update: { name: `${root}/${name}`, fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeFirestore(value)])) }, currentDocument: precondition };
}
async function readHistory(id) {
  const response = await fetch(`${origin}/serviceHistory/${encodeURIComponent(id)}/versions/1`, { headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Historial ${id}: HTTP ${response.status}`);
  return response.json();
}
if (apply) {
  for (const row of plan.services) {
    const document = source.find((item) => item.id === row.id).data;
    const path = `${document.category}_${document.slug}`;
    const currentHistory = await readHistory(row.id);
    if (currentHistory && currentHistory.fields?.content?.mapValue?.fields?.slug?.stringValue !== document.slug) throw new Error(`Historial inicial divergente: ${row.id}`);
    const writes = [];
    if (row.action !== "identical") writes.push(write(`services/${row.id}`, document, row.updateTime ? { updateTime: row.updateTime } : { exists: false }));
    if (!pathById.has(path)) writes.push(write(`servicePaths/${path}`, { id: row.id }, { exists: false }));
    if (!currentHistory) writes.push(write(`serviceHistory/${row.id}/versions/1`, { content: document, legacy: legacy.find((item) => item.id === row.id).data, actor: "migration", action: "migration", at: backup.capturedAt }, { exists: false }));
    if (!writes.length) continue;
    const response = await fetch(`${origin}:commit`, { method: "POST", headers, body: JSON.stringify({ writes }) });
    if (!response.ok) throw new Error(`Fallo atómico en ${row.id}: HTTP ${response.status}; revisar backup-before.json, volver a ejecutar dry-run`);
  }
  const after = reconciliationPlan(source, await list("services"), legacy);
  await saveReport("reconciliation-after.json", after);
  if (after.counts.identical !== source.length) throw new Error("Paridad incompleta tras aplicar");
  console.log(`Emulador: ${after.counts.identical}/${source.length} servicios reconciliados`);
} else console.log(`Dry-run: ${JSON.stringify(plan.counts)}; informe: ${resolve(reportDir, "reconciliation.json")}`);
