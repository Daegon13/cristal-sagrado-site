import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc } from "firebase/firestore";
import { saveDraft, publishDraft, changePublication } from "../admin/catalog-cms.js";

const editedId = "luw1YNCIyzJLXRfQTPb7";
const hiddenId = "409J8YXZXuVmaKGlFb8i";
const hiddenPath = "/magia-roja/amarre-de-amor-total-alma-y-cuerpo/";
const newId = "qa-new-service";
const newPath = "/magia-roja/trabajo-nuevo-de-prueba/";
const newPrice = 7777;
const newShort = "Descripción publicada desde el CMS de prueba.";
const newLong = "Descripción completa publicada desde el CMS de prueba. Alcance simbólico y condiciones por confirmar.";
const newName = "El Lazo Carmesí de prueba";
const newIntent = "vínculo elegido";
const newBenefit = "Reflexión simbólica";
const newIdeal = "Personas que desean conversar";
const newLimit = "No sustituye asesoramiento profesional";
const newCta = "Hola, quiero consultar las condiciones del Lazo Carmesí de prueba.";
const newSeo = { title: "Lazo Carmesí de prueba | Cristal Sagrado", description: "Consulta sobre el alcance del trabajo de prueba." };
const newImages = ["https://example.test/imagen-principal.webp", "https://example.test/imagen-adicional.webp"];
const newTag = "Etiqueta de prueba";
const mode = process.argv[2];

if (mode === "prepare") {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host)) throw new Error("Se requiere emulador local");
  const [hostname, port] = host.split(":");
  const env = await initializeTestEnvironment({ projectId: "demo-cristal-catalog", firestore: { host: hostname, port: Number(port), rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") } });
  try {
    const admin = env.authenticatedContext("qa-editor", { admin: true }).firestore();
    const old = (await getDoc(doc(admin, "services", editedId))).data();
    assert.ok(old);
    await saveDraft(admin, editedId, { ...old, name: newName, price: newPrice, descriptionShort: newShort, descriptionLong: newLong, intent: [newIntent], benefits: [newBenefit], idealFor: [newIdeal], notFor: [newLimit], tags: [newTag], duration: 5, featured: true, ctaText: newCta, seo: newSeo, images: newImages }, { expectedVersion: old.version });
    assert.equal((await getDoc(doc(admin, "services", editedId))).data().price, old.price);
    await publishDraft(admin, editedId, "qa-editor");
    const next = { ...old, id: newId, name: "Trabajo nuevo de prueba", slug: "trabajo-nuevo-de-prueba", descriptionShort: "Nuevo trabajo", descriptionLong: "Descripción completa del nuevo trabajo", price: 1234, seo: { title: "Trabajo nuevo de prueba | Cristal Sagrado", description: "Nuevo trabajo" } };
    await saveDraft(admin, newId, next, { expectedVersion: 0 });
    await publishDraft(admin, newId, "qa-editor");
    await changePublication(admin, hiddenId, "unpublished", "qa-editor");
    console.log("Cambios QA publicados en emulador");
  } finally { await env.cleanup(); }
} else if (mode === "verify") {
  const edited = await readFile(new URL("../dist/magia-roja/el-lazo-carmesi/index.html", import.meta.url), "utf8");
  const category = await readFile(new URL("../dist/magia-roja/index.html", import.meta.url), "utf8");
  const sitemap = await readFile(new URL("../dist/sitemap.xml", import.meta.url), "utf8");
  assert.ok(edited.includes(`$${newPrice}`));
  assert.ok(edited.includes(newShort));
  for (const value of [newName, newLong, newIntent, newBenefit, newIdeal, newLimit, newTag, newSeo.title, newSeo.description, newImages[0], newImages[1]]) assert.ok(edited.includes(value), `Falta campo en ficha: ${value}`);
  assert.ok(edited.includes("5 días"));
  assert.ok(edited.includes(encodeURIComponent(newCta)));
  assert.ok(category.includes(`$${newPrice}`));
  assert.ok(category.includes(newShort));
  assert.ok(category.includes(newName) && category.includes("Destacado") && category.includes(newImages[0]) && category.includes(newTag));
  assert.ok(category.includes('data-cms-static="true"'));
  assert.ok((await stat(new URL(`../dist${newPath}index.html`, import.meta.url))).isFile());
  assert.ok(category.includes(`href="${newPath}"`));
  assert.ok(sitemap.includes(newPath));
  await assert.rejects(stat(new URL(`../dist${hiddenPath}index.html`, import.meta.url)), { code: "ENOENT" });
  assert.ok(!category.includes(`href="${hiddenPath}"`));
  assert.ok(!sitemap.includes(hiddenPath));
  console.log("HTML CMS: precio, descripción, nuevo trabajo y despublicación coherentes");
} else throw new Error("Usá prepare o verify");
