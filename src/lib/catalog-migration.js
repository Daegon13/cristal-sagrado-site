import { getPublicServices, SERVICE_CATEGORIES } from "./public-services.js";
import { seoServices } from "../data/seo-services.js";

const textFields = ["name", "slug", "category", "descriptionShort", "descriptionLong", "ctaText"];
const arrayFields = ["intent", "benefits", "idealFor", "notFor", "images", "tags"];
const seoById = new Map(seoServices.map((entry) => [entry.id, entry]));

export function catalogDocuments(snapshot, now = new Date().toISOString(), rawDocuments = []) {
  const seenIds = new Set();
  const seenPaths = new Set();
  const rawById = new Map(rawDocuments.map((item) => [item.id, item.data]));
  if (rawById.size !== rawDocuments.length) throw new Error("ID duplicado en respaldo raw");
  return getPublicServices(snapshot).map((service) => {
    if (seenIds.has(service.id)) throw new Error(`ID duplicado: ${service.id}`);
    seenIds.add(service.id);
    const path = `${service.category}/${service.slug}`;
    if (seenPaths.has(path)) throw new Error(`URL duplicada: ${path}`);
    seenPaths.add(path);
    if (!SERVICE_CATEGORIES.includes(service.category) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(service.slug)) throw new Error(`Ruta inválida: ${path}`);
    if (service.price !== null && (!Number.isFinite(service.price) || service.price < 0)) throw new Error(`Precio inválido: ${service.id}`);
    const raw = rawById.get(service.id);
    if (rawDocuments.length && !raw) throw new Error(`Falta ${service.id} en respaldo raw`);
    if (raw && (raw.name !== service.name || raw.category !== service.category || Number(raw.price) !== service.price)) throw new Error(`Datos comerciales divergentes: ${service.id}`);
    if (raw && Object.keys(raw).some((key) => !["active", "category", "description", "duration", "name", "order", "price", "updatedAt", "createdAt"].includes(key))) throw new Error(`Campo raw no mapeado: ${service.id}`);
    const document = {
      ...service,
      ...(raw ? { description: raw.description } : {}),
      currency: "UYU",
      tags: [],
      images: [],
      duration: raw?.duration ?? null,
      status: "published",
      seo: seoById.has(service.id)
        ? { title: seoById.get(service.id).title, description: seoById.get(service.id).description }
        : { title: `${service.name} | Cristal Sagrado`, description: service.descriptionShort },
      createdAt: raw?.createdAt || now,
      updatedAt: service.updatedAt || now,
      version: 1
    };
    for (const field of textFields) if (typeof document[field] !== "string" || !document[field].trim()) {
      if (field !== "ctaText") throw new Error(`Campo ${field} inválido: ${service.id}`);
    }
    for (const field of arrayFields) if (!Array.isArray(document[field]) || document[field].some((value) => typeof value !== "string")) throw new Error(`Campo ${field} inválido: ${service.id}`);
    return { id: service.id, data: document };
  });
}

// Compara únicamente campos del origen: metadatos adicionales del admin se conservan.
export function migrationPlan(source, target) {
  const byId = new Map(target.map(({ id, data }) => [id, data]));
  const sourceIds = new Set(source.map(({ id }) => id));
  const create = [], identical = [], conflicts = [];
  for (const { id, data } of source) {
    const existing = byId.get(id);
    if (!existing) { create.push(id); continue; }
    const different = Object.keys(data).filter((key) => key !== "createdAt" && key !== "updatedAt" && JSON.stringify(existing[key]) !== JSON.stringify(data[key]));
    if (different.length) conflicts.push({ id, fields: different });
    else identical.push(id);
  }
  return { create, identical, conflicts, extra: target.filter(({ id }) => !sourceIds.has(id)).map(({ id }) => id), sourceCount: source.length, targetCount: target.length };
}

export function encodeFirestore(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeFirestore) } };
  if (value && typeof value === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, encodeFirestore(entry)])) } };
  throw new Error("Valor Firestore no compatible");
}

export function decodeFirestore(value) {
  if ("nullValue" in value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeFirestore);
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, entry]) => [key, decodeFirestore(entry)]));
  throw new Error("Valor Firestore desconocido");
}
