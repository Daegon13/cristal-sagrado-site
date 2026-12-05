import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { getPublicServices } from "../src/lib/public-services.js";
import { readFile, writeFile } from "node:fs/promises";

const backupPath = new URL("../.local/catalog-migration/live-backup-readonly.json", import.meta.url);
const backup = JSON.parse(await readFile(backupPath, "utf8"));
const rawById = new Map(backup.map((item) => [item.id, item.data]));
const services = getPublicServices(snapshot);
if (services.length !== 52 || rawById.size !== 52) throw new Error("Inventario incompleto");
const lines = [
  "# Inventario del catálogo para migración",
  "",
  "Origen: snapshot pública y respaldo de solo lectura de Firestore del 5 de diciembre de 2026. IDs, nombres, precios y URLs se conservan. `order` ausente en raw se representa con el orden normalizado del snapshot.",
  "",
  "| ID | Trabajo | Categoría | URL | Precio UYU | Duración raw (días) |",
  "| --- | --- | --- | --- | ---: | ---: |"
];
for (const service of services) {
  const raw = rawById.get(service.id);
  if (!raw || raw.name !== service.name || raw.price !== service.price) throw new Error(`Desvío comercial: ${service.id}`);
  const safe = (value) => String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
  lines.push(`| ${service.id} | ${safe(service.name)} | ${service.category} | /magia-${service.category}/${service.slug}/ | ${service.price ?? "—"} | ${raw.duration ?? "—"} |`);
}
lines.push("", `Total: **${services.length} trabajos**.`, "");
await writeFile(new URL("../docs/CMS_INVENTORY.md", import.meta.url), lines.join("\n"), "utf8");
console.log(`Inventario: ${services.length} trabajos`);
