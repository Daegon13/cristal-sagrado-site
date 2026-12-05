import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { allServicePages } from "../src/lib/seo-services.js";
import { prepareApprovedCopy } from "./prepare-approved-copy.mjs";

if (snapshot.version === 1) {
  const result = await prepareApprovedCopy();
  console.log(`Copy aprobado: ${result.count} servicios`);
} else {
  const paths = allServicePages(snapshot);
  if (paths.length !== snapshot.services.length) throw new Error("CMS: rutas y servicios no coinciden");
  console.log(`CMS: ${paths.length} rutas públicas verificadas`);
}
