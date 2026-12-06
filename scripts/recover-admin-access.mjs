// Production Auth audit and narrowly scoped claim recovery. No writes by default.
// Never pass credentials, passwords or tokens as command-line arguments.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { createRequire } from "node:module";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const PROJECT = "casa-minndara";
const ACCOUNTS = [
  { label: "Diego", email: "damgmarin13@gmail.com", uidArg: "expected-diego-uid" },
  { label: "Lucía", email: "mayadalucia@gmail.com", uidArg: "expected-lucia-uid" }
];
const options = Object.fromEntries(process.argv.slice(2).map((arg) => {
  if (!/^--[a-z0-9-]+(?:=.+)?$/.test(arg)) throw new Error("Argumento inválido.");
  const [key, ...value] = arg.slice(2).split("=");
  return [key, value.length ? value.join("=") : true];
}));
const known = new Set(["project", "apply", "rollback", "confirm-production-write", "expected-diego-uid", "expected-lucia-uid", "expected-rules-sha256", "firebase-cli-oauth", "ack-lucia-unverified"]);
for (const key of Object.keys(options)) if (!known.has(key)) throw new Error(`Argumento desconocido: ${key}`);
if (options.apply && options.rollback) throw new Error("Elige aplicar o revertir, no ambos.");
if (options.project !== PROJECT) throw new Error(`Indica --project=${PROJECT} para confirmar el destino.`);
if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Este script no se ejecuta con emuladores activos.");
for (const variable of ["GOOGLE_CLOUD_PROJECT", "GCLOUD_PROJECT", "FIREBASE_CONFIG"]) {
  const value = process.env[variable];
  if (value && variable !== "FIREBASE_CONFIG" && value !== PROJECT) throw new Error(`${variable} apunta a otro proyecto.`);
  if (value && variable === "FIREBASE_CONFIG" && value.trim().startsWith("{")) {
    const config = JSON.parse(value);
    if (config.projectId && config.projectId !== PROJECT) throw new Error("FIREBASE_CONFIG apunta a otro proyecto.");
  }
}
if (options["firebase-cli-oauth"] && options["firebase-cli-oauth"] !== true) throw new Error("--firebase-cli-oauth no acepta un valor.");
if (options["ack-lucia-unverified"] && options["ack-lucia-unverified"] !== true) throw new Error("--ack-lucia-unverified no acepta un valor.");
if (!options["firebase-cli-oauth"] && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error("Falta GOOGLE_APPLICATION_CREDENTIALS. Configura ADC autorizado fuera del chat; no uses credenciales de terceros.");
}
if (!options["firebase-cli-oauth"]) {
  const credentialFile = resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  const credentialMeta = JSON.parse(await readFile(credentialFile, "utf8"));
  if (credentialMeta.project_id && credentialMeta.project_id !== PROJECT) throw new Error("La credencial ADC declara otro proyecto.");
}
if (options.apply || options.rollback) {
  if (options["confirm-production-write"] !== PROJECT) throw new Error(`Las escrituras exigen --confirm-production-write=${PROJECT}.`);
  for (const account of ACCOUNTS) if (typeof options[account.uidArg] !== "string") throw new Error(`Falta --${account.uidArg}=UID_VERIFICADO.`);
}
if (options.apply && !/^[a-f0-9]{64}$/.test(options["expected-rules-sha256"] || "")) {
  throw new Error("Aplicar exige --expected-rules-sha256=HASH_AUDITADO.");
}

let credential;
if (options["firebase-cli-oauth"]) {
  if (!process.env.FIREBASE_TOOLS_AUTH_MODULE) throw new Error("Falta FIREBASE_TOOLS_AUTH_MODULE (ruta local al auth.js de Firebase CLI). ");
  const cliAuth = createRequire(import.meta.url)(resolve(process.env.FIREBASE_TOOLS_AUTH_MODULE));
  const cliAccount = cliAuth.getGlobalDefaultAccount();
  if (cliAccount?.user?.email !== ACCOUNTS[0].email || !cliAccount.tokens?.refresh_token) {
    throw new Error("La sesión de Firebase CLI no corresponde al administrador esperado.");
  }
  credential = {
    async getAccessToken() {
      const token = await cliAuth.getAccessToken(cliAccount.tokens.refresh_token, []);
      if (!token?.access_token) throw new Error("Firebase CLI no devolvió un token válido.");
      return { access_token: token.access_token, expires_in: Math.max(60, Math.floor(((token.expires_at || Date.now() + 3600000) - Date.now()) / 1000)) };
    }
  };
} else {
  credential = applicationDefault();
}
const app = initializeApp({ credential, projectId: PROJECT });
const auth = getAuth(app);
async function auditLiveRules() {
  const { access_token: accessToken } = await credential.getAccessToken();
  const get = async (path) => {
    const response = await fetch(`https://firebaserules.googleapis.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store"
    });
    if (!response.ok) {
      const error = new Error("No se pudo leer la versión desplegada de reglas.");
      error.code = `rules-api-${response.status}`;
      throw error;
    }
    return response.json();
  };
  const release = await get(`projects/${PROJECT}/releases/cloud.firestore`);
  if (!release.rulesetName?.startsWith(`projects/${PROJECT}/rulesets/`)) throw new Error("Ruleset de proyecto inesperado.");
  const ruleset = await get(release.rulesetName);
  const files = ruleset.source?.files || [];
  const deployed = files.map((file) => file.content.replaceAll("\r\n", "\n")).join("\n");
  const local = (await readFile(resolve("firestore.rules"), "utf8")).replaceAll("\r\n", "\n");
  const sha256 = createHash("sha256").update(deployed).digest("hex");
  const matches = [...deployed.matchAll(/match\s+(\/[^\s{]+)\s*\{/g)].map((match) => match[1]);
  console.log(`RULES_AUDIT: ${JSON.stringify({ release: release.name, ruleset: release.rulesetName, sha256, sameAsLocal: files.length === 1 && deployed === local, matchPaths: matches })}`);
  return sha256;
}
const summary = (user) => ({
  email: user.email,
  uid: user.uid,
  disabled: user.disabled,
  emailVerified: user.emailVerified,
  adminPresent: Object.hasOwn(user.customClaims || {}, "admin"),
  adminType: typeof user.customClaims?.admin,
  adminTrue: user.customClaims?.admin === true,
  claimKeys: Object.keys(user.customClaims || {}).sort()
});
const users = [];
try {
  for (const account of ACCOUNTS) {
    const user = await auth.getUserByEmail(account.email);
    if (user.email?.trim().toLowerCase() !== account.email) throw new Error(`Correo inesperado para ${account.label}.`);
    if (options[account.uidArg] && user.uid !== options[account.uidArg]) throw new Error(`UID distinto al esperado para ${account.label}.`);
    users.push(user);
    console.log(`${account.label} (antes): ${JSON.stringify(summary(user))}`);
  }
  const rulesSha = options.rollback ? null : await auditLiveRules();
  if (!options.apply && !options.rollback) {
    console.log(`DRY_RUN: proyecto=${PROJECT}; sin escrituras. Confirma UID, estado y alcance de reglas antes de solicitar autorización.`);
    process.exit(0);
  }
  if (users.some((user) => user.disabled)) throw new Error("Hay una cuenta deshabilitada; no se cambian claims.");
  if (options.apply && rulesSha !== options["expected-rules-sha256"]) throw new Error("Las reglas desplegadas cambiaron desde la auditoría.");
  if (options.apply && !users[1].emailVerified && !options["ack-lucia-unverified"]) {
    throw new Error("Lucía no tiene email verificado; requiere confirmación explícita adicional.");
  }

  if (options.rollback) {
    const backupRoot = resolve(".local", "auth-recovery");
    const backupPath = resolve(options.rollback);
    const rel = relative(backupRoot, backupPath);
    if (rel.startsWith("..") || isAbsolute(rel) || rel === "") throw new Error("El respaldo debe estar dentro de .local/auth-recovery.");
    const backup = JSON.parse(await readFile(backupPath, "utf8"));
    if (backup.project !== PROJECT || backup.accounts?.length !== ACCOUNTS.length) throw new Error("Respaldo de proyecto/cuentas inválido.");
    for (let i = 0; i < ACCOUNTS.length; i++) {
      const user = users[i];
      const saved = backup.accounts[i];
      if (saved.email !== ACCOUNTS[i].email || saved.uid !== user.uid) throw new Error(`Respaldo/UID no coincide para ${ACCOUNTS[i].label}.`);
    }
    for (let i = 0; i < ACCOUNTS.length; i++) {
      const user = users[i];
      const saved = backup.accounts[i];
      const claims = { ...(user.customClaims || {}) };
      if (saved.adminPresent) claims.admin = saved.adminValue;
      else delete claims.admin;
      await auth.setCustomUserClaims(user.uid, claims);
      console.log(`${ACCOUNTS[i].label} (rollback): ${JSON.stringify(summary(await auth.getUser(user.uid)))}`);
    }
    console.log("ROLLBACK_COMPLETE: pedir nueva sesión y verificar acceso/reglas.");
    process.exit(0);
  }

  // Snapshot before the first write; only the previous admin claim is needed for rollback.
  const backupRoot = resolve(".local", "auth-recovery");
  await mkdir(backupRoot, { recursive: true });
  const backupPath = resolve(backupRoot, `claims-${new Date().toISOString().replaceAll(":", "-")}-${randomUUID()}.json`);
  const backup = {
    project: PROJECT,
    createdAt: new Date().toISOString(),
    accounts: users.map((user, i) => ({
      email: ACCOUNTS[i].email,
      uid: user.uid,
      adminPresent: Object.hasOwn(user.customClaims || {}, "admin"),
      adminValue: user.customClaims?.admin ?? null
    }))
  };
  await writeFile(backupPath, JSON.stringify(backup, null, 2), { flag: "wx", mode: 0o600 });
  console.log(`Respaldo local privado: ${backupPath}`);
  for (let i = 0; i < ACCOUNTS.length; i++) {
    const user = users[i];
    const current = await auth.getUser(user.uid);
    if (current.email?.trim().toLowerCase() !== ACCOUNTS[i].email || current.disabled ||
        JSON.stringify(current.customClaims || {}) !== JSON.stringify(user.customClaims || {})) {
      throw new Error(`La cuenta de ${ACCOUNTS[i].label} cambió durante la operación; revisar antes de continuar.`);
    }
    if (current.customClaims?.admin !== true) await auth.setCustomUserClaims(user.uid, { ...(current.customClaims || {}), admin: true });
    console.log(`${ACCOUNTS[i].label} (después): ${JSON.stringify(summary(await auth.getUser(user.uid)))}`);
  }
  console.log("APPLY_COMPLETE: cerrar y abrir sesión para renovar el token; verificar ambas cuentas en el panel público.");
} catch (error) {
  console.error(`AUTH_RECOVERY_FAILED: ${error.code || error.name || "error"}. No se imprimen credenciales.`);
  process.exitCode = 1;
}
