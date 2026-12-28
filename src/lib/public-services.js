import { publication } from "./publishing.js";
import { normalizeService, compareServicesForPublic } from "../../assets/js/service-helpers.js";
import { applyApprovedServiceCopy } from "../../assets/js/approved-copy.js";

export const PUBLIC_FIELDS = ["id", "name", "category", "descriptionShort", "descriptionLong", "price", "order", "active", "slug", "intent", "benefits", "idealFor", "notFor", "featured", "ctaText", "updatedAt"];
export const CMS_PUBLIC_FIELDS = [...PUBLIC_FIELDS, "currency", "duration", "tags", "images", "status", "seo", "createdAt", "version"];
export const SERVICE_CATEGORIES = ["blanca", "roja", "negra", "verde"];

export function sanitizePublicServices(documents, { cms = false } = {}) {
  if (!Array.isArray(documents)) throw new Error("La respuesta de services no es una lista");
  const services = documents.map(({ id, data }) => {
    const normalized = normalizeService(data, id);
    if (!cms) return Object.fromEntries(PUBLIC_FIELDS.map((field) => [field, normalized[field]]));
    if (data.status !== "published" || !Number.isInteger(data.version) || data.version < 1) throw new Error(`Servicio CMS sin migrar: ${id}`);
    return {
      ...Object.fromEntries(PUBLIC_FIELDS.map((field) => [field, normalized[field]])),
      currency: data.currency === "UYU" ? "UYU" : (() => { throw new Error(`Moneda inválida: ${id}`); })(),
      duration: data.duration === null || (Number.isFinite(data.duration) && data.duration >= 0) ? data.duration : null,
      tags: Array.isArray(data.tags) ? data.tags.filter((item) => typeof item === "string") : [],
      images: Array.isArray(data.images) ? data.images.filter((item) => typeof item === "string" && /^https:\/\//.test(item)) : [],
      status: data.status,
      seo: data.seo && typeof data.seo.title === "string" && typeof data.seo.description === "string" ? { title: data.seo.title, description: data.seo.description } : { title: `${normalized.name} | Cristal Sagrado`, description: normalized.descriptionShort },
      createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
      version: data.version
    };
  }).filter((service) => service.active === true && SERVICE_CATEGORIES.includes(service.category));
  services.sort(compareServicesForPublic);
  if (!services.length) throw new Error("La consulta no devolvió servicios públicos activos");
  return services;
}

export function validatePublicSnapshot(snapshot) {
  if (!snapshot || ![1, 2].includes(snapshot.version) || !Array.isArray(snapshot.services) || !snapshot.services.length) throw new Error("Snapshot pública ausente o vacía");
  for (const service of snapshot.services) {
    const allowed = snapshot.version === 2 ? CMS_PUBLIC_FIELDS : PUBLIC_FIELDS;
    if (!service || Object.keys(service).some((key) => !allowed.includes(key)) || service.active !== true || !SERVICE_CATEGORIES.includes(service.category) || !service.id || !service.name || !service.slug || !service.descriptionShort || (snapshot.version === 2 && (service.status !== "published" || service.version < 1))) throw new Error("Snapshot pública inválida o con campos no permitidos");
  }
  return snapshot;
}

export function getPublicServices(snapshot) { return validatePublicSnapshot(snapshot).services.map((service) => snapshot.version === 1 ? applyApprovedServiceCopy(service) : service).map(publication); }
export function getServicesByCategory(snapshot, category) { return getPublicServices(snapshot).filter((service) => service.category === category); }
export function getServiceBySlug(snapshot, category, slug) { return getServicesByCategory(snapshot, category).find((service) => service.slug === slug); }
export function getServiceById(snapshot, id) { return getPublicServices(snapshot).find((service) => service.id === id); }
