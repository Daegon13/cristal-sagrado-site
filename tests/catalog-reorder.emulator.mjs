import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import snapshot from "../src/data/generated/services.public.json" with { type: "json" };
import { catalogDocuments } from "../src/lib/catalog-migration.js";
import { reorderServices, saveDraft } from "../admin/catalog-cms.js";

const [host, portText] = (process.env.FIRESTORE_EMULATOR_HOST || "").split(":");
if (!/^(localhost|127\.0\.0\.1)$/.test(host) || !portText) throw new Error("Emulador local requerido");
const env = await initializeTestEnvironment({ projectId: "demo-cristal-reorder", firestore: { host, port: Number(portText), rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") } });
try {
  await env.clearFirestore();
  const services = catalogDocuments(snapshot).filter((item) => item.data.category === "blanca");
  assert.equal(services.length, 20);
  await env.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    for (const item of services) await setDoc(doc(seed, "services", item.id), item.data);
  });
  const admin = env.authenticatedContext("editor", { admin: true }).firestore();
  const first = services[0];
  await saveDraft(admin, first.id, { ...first.data, price: 9876 }, { expectedVersion: 1 });
  await reorderServices(admin, services.map((item) => item.id).reverse(), "blanca", "editor");
  const current = (await getDoc(doc(admin, "services", first.id))).data();
  const draft = (await getDoc(doc(admin, "serviceDrafts", first.id))).data();
  assert.equal(current.order, 20);
  assert.equal(current.version, 2);
  assert.equal(draft.baseVersion, 2);
  assert.equal(draft.content.order, 20);
  assert.equal(draft.content.price, 9876);
  console.log("Reordenamiento atómico de 20 trabajos y conservación de borrador OK");
} finally { await env.cleanup(); }
