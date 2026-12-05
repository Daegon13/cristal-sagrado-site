import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const project = process.env.GCLOUD_PROJECT || "demo-cristal-catalog";
if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host) || project !== "demo-cristal-catalog") throw new Error("Solo se admite Auth Emulator local con proyecto demo-cristal-catalog");
const output = resolve(".local", "catalog-migration", "dev-admin.json");
let credentials;
try {
  const existing = JSON.parse(await readFile(output, "utf8"));
  if (existing.projectId === project && existing.email && existing.password) credentials = existing;
} catch { /* Primera creación. */ }
const app = getApps()[0] || initializeApp({ projectId: project });
const auth = getAuth(app);
const email = credentials?.email || "lucia-dev@example.test";
const password = credentials?.password || randomBytes(24).toString("base64url");
let user;
try { user = await auth.getUserByEmail(email); }
catch (error) {
  if (error.code !== "auth/user-not-found") throw error;
  user = await auth.createUser({ email, password, emailVerified: true });
}
await auth.setCustomUserClaims(user.uid, { admin: true });
if (!credentials) {
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify({ projectId: project, email, password }, null, 2)}\n`, { flag: "wx" });
}
console.log(`Cuenta de desarrollo lista: ${output}`);
