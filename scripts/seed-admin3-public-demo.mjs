// Seeds only approved public content into a separate LAN demo emulator.
import { readFile } from "node:fs/promises";
import { catalogDocuments, encodeFirestore } from "../src/lib/catalog-migration.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const project = process.env.GCLOUD_PROJECT;
if (!/^(localhost|127\.0\.0\.1):18080$/.test(host || "") || project !== "demo-cristal-catalog") throw new Error("Solo se permite el emulador demo LAN en loopback:18080");
const approved = JSON.parse(await readFile(new URL("../docs/ADMIN_3_APPROVED_CATALOG.json", import.meta.url), "utf8"));
const source = catalogDocuments({ version: 1, services: approved.services });
if (source.length !== 52) throw new Error("Inventario aprobado incompleto");
const root = `projects/${project}/databases/(default)/documents`;
const origin = `http://${host}/v1/${root}`;
const headers = { authorization: "Bearer owner", "content-type": "application/json" };
const check = await fetch(`${origin}/services?pageSize=1`, { headers });
if (!check.ok || (await check.json()).documents?.length) throw new Error("El emulador LAN debe estar vacío");
const write = (path, data) => ({ update: { name: `${root}/${path}`, fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeFirestore(value)])) }, currentDocument: { exists: false } });
for (const { id, data } of source) {
  const path = `${data.category}_${data.slug}`;
  const response = await fetch(`${origin}:commit`, { method: "POST", headers, body: JSON.stringify({ writes: [
    write(`services/${id}`, data),
    write(`servicePaths/${path}`, { id }),
    write(`serviceHistory/${id}/versions/1`, { content: data, actor: "demo-seed", action: "seed", at: new Date().toISOString() })
  ] }) });
  if (!response.ok) throw new Error(`No se pudo preparar el trabajo demo ${id}: HTTP ${response.status}`);
}
console.log("Emulador LAN: 52 trabajos públicos aprobados; sin textos legacy ni datos privados");
