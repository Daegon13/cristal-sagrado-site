import { copyFile, mkdir, readdir, rm } from "node:fs/promises";

const source = new URL("../admin/", import.meta.url);
const target = new URL("../public/admin/", import.meta.url);
await mkdir(target, { recursive: true });
const files = (await readdir(source)).filter((name) => /\.(?:js|html|css)$/.test(name) && name !== "legacy-service-backfill-helpers.js");
await rm(new URL("legacy-service-backfill-helpers.js", target), { force: true });
for (const name of files) await copyFile(new URL(name, source), new URL(name, target));
console.log(`Admin generado: ${files.length} archivos`);
