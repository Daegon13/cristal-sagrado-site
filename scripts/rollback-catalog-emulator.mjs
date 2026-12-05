import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { catalogDocuments, encodeFirestore, decodeFirestore } from "../src/lib/catalog-migration.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const project = process.env.GCLOUD_PROJECT || "demo-cristal-catalog";
if (process.argv[2] !== "--apply" || !host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host) || !project.startsWith("demo-")) throw new Error("Rollback solo con --apply en emulador local demo-");
const backup = JSON.parse(await readFile(resolve(".local/catalog-migration/backup-initial.json"), "utf8"));
if (backup.project !== project || backup.services.length !== 52 || !backup.histories) throw new Error("Respaldo inicial incompleto o de otro proyecto");
const source = catalogDocuments(snapshot, undefined, backup.legacy);
const root = `projects/${project}/databases/(default)/documents`;
const origin = `http://${host}/v1/${root}`;
const headers = { authorization: "Bearer owner", "content-type": "application/json" };
async function get(path) {
  const response = await fetch(`${origin}/${path}`, { headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Lectura ${path}: HTTP ${response.status}`);
  const document = await response.json();
  return { updateTime: document.updateTime, data: Object.fromEntries(Object.entries(document.fields || {}).map(([key, value]) => [key, decodeFirestore(value)])) };
}
const before = new Map(backup.services.map((item) => [item.id, item]));
const priorPaths = new Set(backup.paths.map((item) => item.id));
const tasks = [];
for (const { id, data } of source) {
  const current = await get(`services/${id}`);
  if (!current || Object.keys(current.data).length !== Object.keys(data).length || Object.keys(data).some((key) => JSON.stringify(current.data[key]) !== JSON.stringify(data[key]))) throw new Error(`Servicio ${id} modificado después del corte. Sin rollback.`);
  const path = `${data.category}_${data.slug}`;
  const currentPath = await get(`servicePaths/${path}`);
  const history = await get(`serviceHistory/${id}/versions/1`);
  if (!currentPath || currentPath.data.id !== id || !history || history.data.actor !== "migration") throw new Error(`Ruta o historial de ${id} divergente. Sin rollback.`);
  tasks.push({ id, current, currentPath, history, path, old: before.get(id) });
}
for (const task of tasks) {
  const writes = [];
  if (task.old) writes.push({ update: { name: `${root}/services/${task.id}`, fields: Object.fromEntries(Object.entries(task.old.data).map(([key, value]) => [key, encodeFirestore(value)])) }, currentDocument: { updateTime: task.current.updateTime } });
  else writes.push({ delete: `${root}/services/${task.id}`, currentDocument: { updateTime: task.current.updateTime } });
  if (!priorPaths.has(task.path)) writes.push({ delete: `${root}/servicePaths/${task.path}`, currentDocument: { updateTime: task.currentPath.updateTime } });
  if (!backup.histories[task.id]) writes.push({ delete: `${root}/serviceHistory/${task.id}/versions/1`, currentDocument: { updateTime: task.history.updateTime } });
  const response = await fetch(`${origin}:commit`, { method: "POST", headers, body: JSON.stringify({ writes }) });
  if (!response.ok) throw new Error(`Rollback de ${task.id}: HTTP ${response.status}. Revisar estado antes de reintentar.`);
}
console.log(`Rollback controlado: ${tasks.length} servicios restaurados en el emulador`);
