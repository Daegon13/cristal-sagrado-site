import assert from "node:assert/strict";
import { test } from "node:test";
import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { catalogDocuments, migrationPlan, reconciliationPlan, encodeFirestore, decodeFirestore } from "../src/lib/catalog-migration.js";
import { getPublicServices, CMS_PUBLIC_FIELDS } from "../src/lib/public-services.js";

test("los 52 trabajos y URL aprobados forman un origen estable", () => {
  const source = catalogDocuments(snapshot, "2026-12-05T00:00:00.000Z");
  assert.equal(source.length, 52);
  assert.equal(new Set(source.map((item) => item.id)).size, 52);
  assert.equal(new Set(source.map((item) => `${item.data.category}/${item.data.slug}`)).size, 52);
  assert.ok(source.every((item) => item.data.status === "published" && item.data.currency === "UYU" && item.data.version === 1));
  assert.ok(source.every((item) => item.data.descriptionShort === getPublicServices(snapshot).find((s) => s.id === item.id).descriptionShort));
  assert.throws(() => catalogDocuments({ ...snapshot, services: [...snapshot.services, snapshot.services[0]] }), /duplicado/);
});

test("la migración es idempotente y detiene conflictos sin sobrescribir", () => {
  const source = catalogDocuments(snapshot, "2026-12-05T00:00:00.000Z");
  assert.equal(migrationPlan(source, []).create.length, 52);
  assert.equal(migrationPlan(source, source).identical.length, 52);
  const changed = [{ id: source[0].id, data: { ...source[0].data, price: 1 } }];
  assert.deepEqual(migrationPlan(source, changed).conflicts[0].fields, ["price"]);
  assert.deepEqual(migrationPlan(source, [...source, { id: "other", data: {} }]).extra, ["other"]);
});

test("codificación Firestore conserva campos compuestos", () => {
  const data = { price: 1.5, seo: { title: "Título", description: "Texto" }, tags: ["a"], duration: null };
  for (const value of Object.values(data)) assert.deepEqual(decodeFirestore(encodeFirestore(value)), value);
});

test("un respaldo raw conserva duración y aísla la descripción legacy", () => {
  const first = snapshot.services[0];
  const raw = snapshot.services.map((item) => ({ id: item.id, data: { name: item.name, category: item.category, price: item.price, description: "Texto legacy", duration: 7 } }));
  const source = catalogDocuments(snapshot, "2026-12-05T00:00:00.000Z", raw);
  assert.equal(source[0].id, first.id);
  assert.equal(source[0].data.duration, 7);
  assert.equal(source[0].data.description, undefined);
  assert.ok(source[0].data.order < 100);
  raw[0].data.price = 1;
  assert.throws(() => catalogDocuments(snapshot, "2026-12-05T00:00:00.000Z", raw), /comerciales/);
});

test("los 52 documentos legacy existentes se pueden reconciliar sin cambiar IDs", () => {
  const legacy = snapshot.services.map((item) => ({ id: item.id, data: { name: item.name, category: item.category, price: item.price, description: "Texto histórico", duration: 3, active: true } }));
  const source = catalogDocuments(snapshot, "2026-12-05T00:00:00.000Z", legacy);
  const plan = reconciliationPlan(source, legacy, legacy);
  assert.equal(plan.counts.update, 52);
  assert.equal(plan.counts.conflict, 0);
  assert.equal(reconciliationPlan(source, source, legacy).counts.identical, 52);
  const changed = structuredClone(legacy);
  changed[0].data.price = 1;
  assert.equal(reconciliationPlan(source, changed, legacy).counts.conflict, 1);
});

test("snapshot CMS v2 usa el texto publicado y no el overlay anterior", () => {
  const source = catalogDocuments(snapshot);
  const services = source.map(({ data }) => Object.fromEntries(CMS_PUBLIC_FIELDS.map((field) => [field, data[field]])));
  const changed = services.map((service, index) => index === 0 ? { ...service, descriptionShort: "Edición publicada en CMS" } : service);
  assert.equal(getPublicServices({ version: 2, services: changed })[0].descriptionShort, "Edición publicada en CMS");
});
