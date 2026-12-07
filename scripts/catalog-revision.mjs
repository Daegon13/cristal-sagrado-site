import { createHash } from "node:crypto";
import { readFile, writeFile, appendFile } from "node:fs/promises";
import { fetchPublicServices } from "./sync-public-services.mjs";

const mode = process.argv[2];
const revision = (services) => createHash("sha256").update(JSON.stringify(services)).digest("hex");
if (mode === "build") {
  const snapshot = JSON.parse(await readFile(new URL("../src/data/generated/services.public.json", import.meta.url), "utf8"));
  const manifest = { schema: 2, snapshotVersion: snapshot.version, revision: revision(snapshot.services), versions: Object.fromEntries(snapshot.services.map(({ id, version }) => [id, version || 0])), activeIds: snapshot.services.map(({ id }) => id), cmsWritesEnabled: snapshot.version === 2 && process.env.CATALOG_CMS_ENABLED === "1" && process.env.CATALOG_ADMIN_WRITES_ENABLED === "1", builtAt: new Date().toISOString(), commit: process.env.GITHUB_SHA || "local" };
  await writeFile(new URL("../public/catalog-revision.json", import.meta.url), `${JSON.stringify(manifest)}\n`, "utf8");
  console.log(`Revisión de build: ${manifest.revision}`);
} else if (mode === "check") {
  if (process.env.CATALOG_CMS_ENABLED !== "1") throw new Error("La comprobación programada exige CMS activo");
  const current = revision(await fetchPublicServices());
  let deployed;
  try {
    const response = await fetch(`https://cristal-sagrado.com/catalog-revision.json?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (response.ok) deployed = await response.json();
    else if (response.status !== 404) throw new Error(`Manifiesto desplegado: HTTP ${response.status}`);
  } catch (error) { throw new Error(`No se pudo verificar la revisión desplegada: ${error.message}`); }
  const desiredWrites = process.env.CATALOG_ADMIN_WRITES_ENABLED === "1";
  const changed = deployed?.snapshotVersion !== 2 || deployed?.revision !== current || deployed?.cmsWritesEnabled !== desiredWrites;
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  console.log(`Firestore ${current}; Pages ${deployed?.revision || "ausente"}; build ${changed ? "necesario" : "omitido"}`);
} else throw new Error("Usá build o check");
