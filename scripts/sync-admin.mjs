import { copyFile, mkdir, readdir } from "node:fs/promises";

const source = new URL("../admin/", import.meta.url);
const target = new URL("../public/admin/", import.meta.url);
await mkdir(target, { recursive: true });
const files = (await readdir(source)).filter((name) => /\.(?:js|html|css)$/.test(name));
for (const name of files) await copyFile(new URL(name, source), new URL(name, target));
console.log(`Admin generado: ${files.length} archivos`);
