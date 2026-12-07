// Production catalog cutover. Dry run is the default. Never use the emulator migrator here.
import { readFile, mkdir, writeFile, readdir } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { initializeApp, applicationDefault, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { catalogDocuments, reconciliationPlan } from "../src/lib/catalog-migration.js";
import { ALLOWED_EMAILS, firebaseConfig } from "../admin/config.js";
import { decodeFirestoreValue } from "./sync-public-services.mjs";
import { equal, firestoreUpdateStamp, matchesMigratedCatalog } from "./catalog-cutover-state.mjs";

const PROJECT = "casa-minndara";
const ROOT = resolve(".local", "admin-3-cutover");
const options = Object.fromEntries(process.argv.slice(2).map((argument) => {
  if (!/^--[a-z0-9-]+(?:=.+)?$/.test(argument)) throw new Error("Opción inválida");
  const [key, ...parts] = argument.slice(2).split("=");
  return [key, parts.length ? parts.join("=") : true];
}));
const known = new Set(["project", "plan", "apply", "rollback", "confirm-production-write", "expected-rules-sha256", "firebase-cli-oauth"]);
for (const key of Object.keys(options)) if (!known.has(key)) throw new Error(`Opción desconocida: ${key}`);
if (options.project !== PROJECT || firebaseConfig.projectId !== PROJECT) throw new Error("Proyecto de destino incorrecto");
if (options.apply && options.rollback) throw new Error("Elegí aplicar o revertir");
if (options["firebase-cli-oauth"] && options["firebase-cli-oauth"] !== true) throw new Error("--firebase-cli-oauth no acepta valor");
if (options["firebase-cli-oauth"] && (options.apply || options.rollback)) throw new Error("La sesión CLI solo permite dry run; escrituras requieren ADC");
if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error("Este ejecutor no admite emuladores");
for (const variable of ["GOOGLE_CLOUD_PROJECT", "GCLOUD_PROJECT"]) if (process.env[variable] && process.env[variable] !== PROJECT) throw new Error(`${variable} apunta a otro proyecto`);
if (process.env.FIREBASE_CONFIG?.trim().startsWith("{") && JSON.parse(process.env.FIREBASE_CONFIG).projectId !== PROJECT) throw new Error("FIREBASE_CONFIG apunta a otro proyecto");
if (options.apply || options.rollback) {
  if (options["confirm-production-write"] !== PROJECT || !/^[a-f0-9]{64}$/.test(options["expected-rules-sha256"] || "")) throw new Error("Escritura exige confirmación del proyecto y hash de reglas auditadas");
  if (!options.plan || typeof options.plan !== "string") throw new Error("Escritura exige --plan=RUTA_PRIVADA");
}
let credential;
if (options["firebase-cli-oauth"]) {
  if (!process.env.FIREBASE_TOOLS_AUTH_MODULE) throw new Error("Falta el módulo local de autenticación Firebase CLI");
  const cli = createRequire(import.meta.url)(resolve(process.env.FIREBASE_TOOLS_AUTH_MODULE));
  const account = cli.getGlobalDefaultAccount();
  if (!ALLOWED_EMAILS.includes(account?.user?.email) || !account.tokens?.refresh_token) throw new Error("La sesión CLI no corresponde a un administrador autorizado");
  credential = { async getAccessToken() {
    const token = await cli.getAccessToken(account.tokens.refresh_token, []);
    if (!token?.access_token) throw new Error("Firebase CLI no devolvió acceso válido");
    return { access_token: token.access_token, expires_in: 3600 };
  } };
} else {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) throw new Error("El ejecutor Admin SDK exige ADC legítimas configuradas fuera del repositorio");
  const meta = JSON.parse(await readFile(resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS), "utf8"));
  if (meta.project_id && meta.project_id !== PROJECT) throw new Error("ADC de otro proyecto");
  credential = applicationDefault();
}
const app = initializeApp({ credential, projectId: PROJECT });
const db = options["firebase-cli-oauth"] ? null : getFirestore(app);
const hash = (value) => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
const plain = (value) => JSON.parse(JSON.stringify(value));
const stamp = (snapshot) => snapshot.exists ? `${snapshot.updateTime.seconds}.${snapshot.updateTime.nanoseconds}` : null;
const capture = (snapshot) => ({ id: snapshot.id, exists: snapshot.exists, updateTime: stamp(snapshot), data: snapshot.exists ? plain(snapshot.data()) : null });
const ref = (collection, id) => db.collection(collection).doc(id);

async function rulesAudit() {
  const token = await credential.getAccessToken();
  const load = async (path) => {
    const response = await fetch(`https://firebaserules.googleapis.com/v1/${path}`, { headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Reglas: HTTP ${response.status}`);
    return response.json();
  };
  const release = await load(`projects/${PROJECT}/releases/cloud.firestore`);
  const ruleset = await load(release.rulesetName);
  const files = ruleset.source?.files || [];
  const deployed = files.map((file) => file.content.replaceAll("\r\n", "\n")).join("\n");
  const local = (await readFile(resolve("firestore.rules"), "utf8")).replaceAll("\r\n", "\n");
  return { sha256: hash(deployed), sameAsLocal: files.length === 1 && deployed === local, release: release.name };
}
async function claimsAudit() {
  const auth = getAuth(app);
  const accounts = [];
  for (const email of ALLOWED_EMAILS) {
    const user = await auth.getUserByEmail(email);
    accounts.push({ email, enabled: !user.disabled, admin: user.customClaims?.admin === true });
  }
  return accounts;
}
async function captureCollections() {
  if (options["firebase-cli-oauth"]) return captureCollectionsRest();
  const services = (await db.collection("services").get()).docs.map(capture);
  const drafts = (await db.collection("serviceDrafts").get()).docs.map(capture);
  const paths = (await db.collection("servicePaths").get()).docs.map(capture);
  const history = [];
  const parents = await db.collection("serviceHistory").listDocuments();
  for (const parent of parents) {
    for (const item of (await parent.collection("versions").get()).docs) history.push({ parentId: parent.id, ...capture(item) });
  }
  return { services, drafts, paths, history };
}
async function captureCollectionsRest() {
  const token = await credential.getAccessToken();
  const root = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  const list = async (path) => {
    const items = [];
    let next = "";
    do {
      const url = `${root}/${path}?pageSize=100${next ? `&pageToken=${encodeURIComponent(next)}` : ""}`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`Lectura ${path}: HTTP ${response.status}`);
      const body = await response.json();
      const decodeFields = (fields) => Object.fromEntries(Object.entries(fields || {}).map(([key, value]) => {
        const decoded = decodeFirestoreValue(value);
        if (decoded === undefined) throw new Error(`Campo no compatible con respaldo JSON: ${path}/${key}`);
        return [key, decoded];
      }));
      items.push(...(body.documents || []).map((item) => ({
        id: item.name.split("/").at(-1), exists: true, updateTime: firestoreUpdateStamp(item.updateTime),
        data: decodeFields(item.fields)
      })));
      next = body.nextPageToken || "";
    } while (next);
    return items;
  };
  const services = await list("services");
  const drafts = await list("serviceDrafts");
  const paths = await list("servicePaths");
  const history = [];
  for (const service of services) {
    for (const item of await list(`serviceHistory/${service.id}/versions`)) history.push({ parentId: service.id, ...item });
  }
  return { services, drafts, paths, history };
}
function privatePath(input) {
  const path = resolve(input);
  const rel = relative(ROOT, path);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("El plan debe estar en .local/admin-3-cutover");
  return path;
}
async function savePrivate(filename, value) {
  await mkdir(ROOT, { recursive: true, mode: 0o700 });
  const path = resolve(ROOT, filename);
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx", mode: 0o600 });
  return path;
}
const selected = options.plan ? JSON.parse(await readFile(privatePath(options.plan), "utf8")) : null;
if (selected && (selected.project !== PROJECT || selected.schema !== 1 || selected.digest !== hash({ approved: selected.approved, before: selected.before, source: selected.source, report: selected.report, conflicts: selected.conflicts }))) throw new Error("Plan privado inválido o alterado");
try {
  const rules = await rulesAudit();
  const accounts = await claimsAudit();
  console.log(`PRECHECK ${JSON.stringify({ project: PROJECT, rules, accounts })}`);
  if (!options.apply && !options.rollback) {
    const approved = JSON.parse(await readFile(resolve("docs/ADMIN_3_APPROVED_CATALOG.json"), "utf8"));
    if (approved.services?.length !== 52 || approved.sourceCommit !== "983330cfdc203c59cb06a63512d331efedeebe13") throw new Error("Inventario aprobado incorrecto");
    const before = await captureCollections();
    const legacy = before.services.map(({ id, data }) => ({ id, data }));
    const source = catalogDocuments({ version: 1, services: approved.services }, undefined, legacy);
    const report = reconciliationPlan(source, before.services, legacy);
    const expectedPaths = new Set(source.map(({ data }) => `${data.category}_${data.slug}`));
    const conflicts = [
      ...report.extra.map((id) => `Trabajo no inventariado: ${id}`),
      ...report.services.filter((item) => item.conflicts.length).map((item) => `${item.id}: ${item.conflicts.join(", ")}`),
      ...before.paths.filter((item) => expectedPaths.has(item.id) && !source.some(({ id, data }) => `${data.category}_${data.slug}` === item.id && item.data.id === id)).map((item) => `URL ocupada: ${item.id}`),
      ...before.history.filter((item) => item.id === "1" && source.some((service) => service.id === item.parentId)).map((item) => `Historial inicial existente: ${item.parentId}`),
      ...before.drafts.filter((item) => source.some((service) => service.id === item.id)).map((item) => `Borrador existente: ${item.id}`),
      ...(before.paths.length !== 0 ? ["Hay rutas anteriores; revisar antes del corte inicial"] : []),
      ...(before.history.length !== 0 ? ["Hay historial anterior; revisar antes del corte inicial"] : []),
      ...(before.drafts.length !== 0 ? ["Hay borradores anteriores; revisar antes del corte inicial"] : [])
    ];
    const plan = { schema: 1, project: PROJECT, createdAt: new Date().toISOString(), approved: { sourceCommit: approved.sourceCommit, sourceSnapshotSha256: approved.sourceSnapshotSha256, ids: source.map(({ id }) => id) }, before, source, report, conflicts, rules, accounts };
    plan.digest = hash({ approved: plan.approved, before, source, report, conflicts });
    const path = await savePrivate(`plan-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.json`, plan);
    console.log(`DRY_RUN ${JSON.stringify({ path, counts: report.counts, conflicts: conflicts.length, sourceCount: source.length, liveCount: before.services.length })}`);
    process.exitCode = conflicts.length ? 2 : 0;
  } else {
    if (rules.sha256 !== options["expected-rules-sha256"] || !rules.sameAsLocal || accounts.some((item) => !item.enabled || !item.admin)) throw new Error("Reglas o permisos reales incompatibles; sin escrituras");
    if (selected.conflicts?.length || selected.source?.length !== 52 || selected.before?.services?.length !== 52 || selected.before.paths.length || selected.before.history.length || selected.before.drafts.length) throw new Error("Plan incompleto o con conflictos");
    const approved = JSON.parse(await readFile(resolve("docs/ADMIN_3_APPROVED_CATALOG.json"), "utf8"));
    const recomputed = catalogDocuments({ version: 1, services: approved.services }, undefined, selected.before.services.map(({ id, data }) => ({ id, data })));
    if (!equal(recomputed, selected.source) || selected.approved.sourceSnapshotSha256 !== approved.sourceSnapshotSha256) throw new Error("El plan difiere del catálogo aprobado congelado");
    const current = await captureCollections();
    const alreadyApplied = matchesMigratedCatalog(current, selected.source, selected.before, selected.createdAt);
    if (options.apply) {
      if (alreadyApplied) {
        const intents = (await readdir(ROOT)).filter((name) => name.startsWith("intent-") && name.endsWith(".json"));
        const matching = [];
        for (const name of intents) { const intent = JSON.parse(await readFile(resolve(ROOT, name), "utf8")); if (intent.planDigest === selected.digest && intent.project === PROJECT) matching.push(intent); }
        if (matching.length !== 1) throw new Error("Catálogo ya migrado, pero falta un intento único para recuperar el recibo; revisar manualmente");
        const backup = JSON.parse(await readFile(privatePath(matching[0].backupPath), "utf8"));
        if (backup.planDigest !== selected.digest || !equal(backup.before, selected.before)) throw new Error("Respaldo de recuperación inconsistente");
        const receipt = await savePrivate(`receipt-recovered-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.json`, { project: PROJECT, planDigest: selected.digest, backupPath: matching[0].backupPath, after: current });
        console.log(`ALREADY_APPLIED ${JSON.stringify({ services: selected.source.length, receipt, writes: 0 })}`);
      } else {
      if (!equal(current, selected.before)) throw new Error("Los documentos cambiaron desde el dry-run; generar un plan nuevo");
      const backupPath = await savePrivate(`backup-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.json`, { project: PROJECT, planDigest: selected.digest, capturedAt: new Date().toISOString(), before: current });
      await savePrivate(`intent-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.json`, { project: PROJECT, planDigest: selected.digest, backupPath });
      console.log(`BACKUP_PRIVATE ${backupPath}`);
      await db.runTransaction(async (tx) => {
        const reads = [];
        for (const item of selected.before.services) reads.push([ref("services", item.id), item]);
        for (const { id, data } of selected.source) {
          const pathId = `${data.category}_${data.slug}`;
          reads.push([ref("servicePaths", pathId), selected.before.paths.find((item) => item.id === pathId) || { exists: false, updateTime: null }]);
          reads.push([ref("serviceHistory", id).collection("versions").doc("1"), { exists: false, updateTime: null }]);
        }
        const snapshots = await Promise.all(reads.map(([document]) => tx.get(document)));
        snapshots.forEach((snapshot, index) => { const expected = reads[index][1]; if (snapshot.exists !== expected.exists || stamp(snapshot) !== expected.updateTime) throw new Error(`Conflicto concurrente: ${snapshot.ref.path}`); });
        for (const { id, data } of selected.source) {
          const old = selected.before.services.find((item) => item.id === id);
          tx.set(ref("services", id), data);
          tx.set(ref("servicePaths", `${data.category}_${data.slug}`), { id });
          tx.set(ref("serviceHistory", id).collection("versions").doc("1"), { content: data, legacy: old.data, actor: "migration", action: "migration", at: selected.createdAt });
        }
      });
      const after = await captureCollections();
      if (!matchesMigratedCatalog(after, selected.source, selected.before, selected.createdAt)) throw new Error("Paridad posterior incompleta; revisar antes de habilitar el CMS");
      const receipt = await savePrivate(`receipt-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.json`, { project: PROJECT, planDigest: selected.digest, backupPath, after });
      console.log(`APPLY_COMPLETE ${JSON.stringify({ services: selected.source.length, receipt })}`);
      }
    } else {
      if (typeof options.rollback !== "string") throw new Error("Rollback exige --rollback=RUTA_RECIBO");
      const receipt = JSON.parse(await readFile(privatePath(options.rollback), "utf8"));
      if (receipt.project !== PROJECT || receipt.planDigest !== selected.digest) throw new Error("Recibo de otro plan");
      const backup = JSON.parse(await readFile(privatePath(receipt.backupPath), "utf8"));
      if (backup.project !== PROJECT || backup.planDigest !== selected.digest) throw new Error("Respaldo inválido");
      if (!equal(current, receipt.after)) throw new Error("Hubo cambios posteriores; rollback automático detenido para no perder ediciones");
      await db.runTransaction(async (tx) => {
        const reads = [];
        for (const item of receipt.after.services) reads.push([ref("services", item.id), item]);
        for (const item of receipt.after.paths) reads.push([ref("servicePaths", item.id), item]);
        for (const item of receipt.after.history) reads.push([ref("serviceHistory", item.parentId).collection("versions").doc(item.id), item]);
        const snapshots = await Promise.all(reads.map(([document]) => tx.get(document)));
        snapshots.forEach((snapshot, index) => { const expected = reads[index][1]; if (snapshot.exists !== expected.exists || stamp(snapshot) !== expected.updateTime) throw new Error(`Conflicto concurrente: ${snapshot.ref.path}`); });
        const restore = (document, item) => item ? tx.set(document, item.data) : tx.delete(document);
        for (const item of receipt.after.services) restore(ref("services", item.id), backup.before.services.find((entry) => entry.id === item.id));
        for (const item of receipt.after.paths) if (!backup.before.paths.some((entry) => entry.id === item.id)) tx.delete(ref("servicePaths", item.id));
        for (const item of receipt.after.history) if (!backup.before.history.some((entry) => entry.parentId === item.parentId && entry.id === item.id)) tx.delete(ref("serviceHistory", item.parentId).collection("versions").doc(item.id));
      });
      console.log("ROLLBACK_COMPLETE: verificar 52 documentos, reglas y sitio antes de reactivar escrituras");
    }
  }
} finally { await deleteApp(app); }
