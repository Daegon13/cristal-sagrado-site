import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { encodeFirestore } from "../src/lib/catalog-migration.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const project = process.env.GCLOUD_PROJECT || "demo-cristal-catalog";
if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host) || !project.startsWith("demo-")) throw new Error("Solo se permite emulador local de proyecto demo-");
const backup = JSON.parse(await readFile(resolve(".local/catalog-migration/live-backup-readonly.json"), "utf8"));
if (backup.length !== 52) throw new Error("El respaldo legacy debe contener 52 documentos");
const base = `http://${host}/v1/projects/${project}/databases/(default)/documents/services`;
const headers = { authorization: "Bearer owner", "content-type": "application/json" };
const check = await fetch(`${base}?pageSize=1`, { headers });
if (!check.ok || (await check.json()).documents?.length) throw new Error("El emulador no está vacío; no se importan documentos");
for (const { id, data } of backup) {
  const response = await fetch(`${base}/${encodeURIComponent(id)}?currentDocument.exists=false`, { method: "PATCH", headers, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeFirestore(value)])) }) });
  if (!response.ok) throw new Error(`Importación ${id}: HTTP ${response.status}`);
}
console.log(`Importados ${backup.length} documentos legacy existentes al emulador`);
