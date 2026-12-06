// Read-only production inventory using the authorized Firebase CLI session.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { firebaseConfig, ALLOWED_EMAILS } from "../admin/config.js";

if (process.argv[2] !== "--project=casa-minndara" || firebaseConfig.projectId !== "casa-minndara" || process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Proyecto de auditoría incorrecto");
if (!process.env.FIREBASE_TOOLS_AUTH_MODULE) throw new Error("Falta la ruta local del módulo de autenticación Firebase CLI");
const cli = createRequire(import.meta.url)(resolve(process.env.FIREBASE_TOOLS_AUTH_MODULE));
const account = cli.getGlobalDefaultAccount();
if (!ALLOWED_EMAILS.includes(account?.user?.email) || !account.tokens?.refresh_token) throw new Error("La sesión CLI no corresponde a una cuenta autorizada");
const token = await cli.getAccessToken(account.tokens.refresh_token, []);
if (!token?.access_token) throw new Error("No se obtuvo acceso de lectura");
const root = "https://firestore.googleapis.com/v1/projects/casa-minndara/databases/(default)/documents";
async function list(path) {
  const items = [];
  let next = "";
  do {
    const url = `${root}/${path}?pageSize=100${next ? `&pageToken=${encodeURIComponent(next)}` : ""}`;
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Lectura ${path}: HTTP ${response.status}`);
    const body = await response.json();
    items.push(...(body.documents || []).map((item) => ({ id: item.name.split("/").at(-1), updateTime: item.updateTime, fields: Object.keys(item.fields || {}).sort() })));
    next = body.nextPageToken || "";
  } while (next);
  return items;
}
const services = await list("services");
const drafts = await list("serviceDrafts");
const paths = await list("servicePaths");
const history = [];
for (const service of services) {
  const versions = await list(`serviceHistory/${service.id}/versions`);
  history.push({ id: service.id, versions: versions.map((item) => item.id) });
}
const report = { project: "casa-minndara", checkedAt: new Date().toISOString(), serviceCount: services.length, draftCount: drafts.length, pathCount: paths.length, historyVersionCount: history.reduce((count, item) => count + item.versions.length, 0), serviceFieldCounts: Object.fromEntries([...new Set(services.flatMap((item) => item.fields))].sort().map((field) => [field, services.filter((item) => item.fields.includes(field)).length])), ids: services.map((item) => item.id), draftIds: drafts.map((item) => item.id), pathIds: paths.map((item) => item.id), history };
const dir = resolve(".local", "admin-3-cutover");
await mkdir(dir, { recursive: true, mode: 0o700 });
await writeFile(resolve(dir, "structure-readonly.json"), `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
console.log(`READ_ONLY_STRUCTURE ${JSON.stringify({ serviceCount: report.serviceCount, draftCount: report.draftCount, pathCount: report.pathCount, historyVersionCount: report.historyVersionCount, serviceFieldCounts: report.serviceFieldCounts })}`);
