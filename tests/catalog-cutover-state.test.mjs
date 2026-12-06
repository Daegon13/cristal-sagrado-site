import assert from "node:assert/strict";
import test from "node:test";
import { matchesMigratedCatalog } from "../scripts/catalog-cutover-state.mjs";

const migratedAt = "2026-12-06T00:00:00.000Z";
const source = Array.from({ length: 52 }, (_, index) => ({ id: `id-${index}`, data: { id: `id-${index}`, category: "roja", slug: `slug-${index}`, version: 1 } }));
const before = { services: source.map(({ id }) => ({ id, data: { name: `Legacy ${id}` } })) };
const state = {
  services: source.map(({ id, data }) => ({ id, data: { version: 1, slug: data.slug, category: "roja", id } })),
  paths: source.map(({ id, data }) => ({ id: `roja_${data.slug}`, data: { id } })),
  history: source.map(({ id, data }) => ({ id: "1", parentId: id, data: { content: data, legacy: before.services.find((item) => item.id === id).data, actor: "migration", action: "migration", at: migratedAt } })),
  drafts: []
};

test("el recibo de corte exige paridad de servicios, rutas e historial sin documentos extra", () => {
  assert.equal(matchesMigratedCatalog(state, source, before, migratedAt), true);
  assert.equal(matchesMigratedCatalog({ ...state, services: [...state.services, { id: "new", data: {} }] }, source, before, migratedAt), false);
  assert.equal(matchesMigratedCatalog({ ...state, paths: [...state.paths, { id: "unexpected", data: {} }] }, source, before, migratedAt), false);
  assert.equal(matchesMigratedCatalog({ ...state, drafts: [{ id: "id-0" }] }, source, before, migratedAt), false);
  const changedHistory = structuredClone(state);
  changedHistory.history[0].data.legacy.name = "Changed";
  assert.equal(matchesMigratedCatalog(changedHistory, source, before, migratedAt), false);
});
