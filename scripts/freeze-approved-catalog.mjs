import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { getPublicServices } from "../src/lib/public-services.js";

const source = await readFile(new URL("../src/data/generated/services.public.json", import.meta.url), "utf8");
const snapshot = JSON.parse(source);
const services = getPublicServices(snapshot);
if (snapshot.version !== 1 || services.length !== 52) throw new Error("La fuente aprobada debe ser v1 con 52 servicios");
const frozen = {
  sourceCommit: "983330cfdc203c59cb06a63512d331efedeebe13",
  sourceSnapshotSha256: createHash("sha256").update(source).digest("hex"),
  services
};
await writeFile(new URL("../docs/ADMIN_3_APPROVED_CATALOG.json", import.meta.url), `${JSON.stringify(frozen, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(`Catálogo aprobado congelado: ${services.length} trabajos; SHA-256 ${frozen.sourceSnapshotSha256}`);
