import { slugifyServiceName } from "../assets/js/service-helpers.js";
import { WHATSAPP_NUMBER, buildDirectServiceUrl } from "../assets/js/whatsapp.js";

const ARRAY_FIELDS = ["intent", "benefits", "idealFor", "notFor"];

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function linesToStringArray(value) {
  const seen = new Set();
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => {
      const key = line.toLocaleLowerCase("es");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function stringArrayToLines(value) {
  if (!Array.isArray(value)) return "";
  return value
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .join("\n");
}

export function sanitizeSlug(value, fallbackName = "") {
  const manualSlug = String(value ?? "").trim();
  return manualSlug || slugifyServiceName(fallbackName);
}

export function getServiceWhatsappMessage({ name = "", ctaText = "" } = {}) {
  const url = buildDirectServiceUrl(name, ctaText);
  return url ? new URL(url).searchParams.get("text") : "";
}

export function buildServiceWhatsappPreviewUrl(service, whatsappNumber = WHATSAPP_NUMBER) {
  const url = buildDirectServiceUrl(service.name, service.ctaText);
  return url ? url.replace(`wa.me/${WHATSAPP_NUMBER}`, `wa.me/${whatsappNumber}`) : "";
}

export function serviceFormDataToPayload(formData, { category, existing = null, now = new Date() } = {}) {
  const name = String(formData.get("name") ?? formData.get("title") ?? "").trim();
  const payload = {
    name,
    category: String(category ?? formData.get("category") ?? "").trim(),
    price: parseOptionalNumber(formData.get("price")),
    duration: parseOptionalNumber(formData.get("duration")),
    order: parseOptionalNumber(formData.get("order"), 0),
    active: formData.has("active"),
    slug: sanitizeSlug(formData.get("slug"), name),
    descriptionShort: String(formData.get("descriptionShort") ?? "").trim(),
    descriptionLong: String(formData.get("descriptionLong") ?? "").trim(),
    featured: formData.has("featured"),
    ctaText: String(formData.get("ctaText") ?? "").trim(),
    updatedAt: now.toISOString()
  };

  ARRAY_FIELDS.forEach((field) => {
    payload[field] = linesToStringArray(formData.get(field));
  });
  if (formData.has("tags")) payload.tags = linesToStringArray(formData.get("tags"));
  if (formData.has("images")) {
    payload.images = linesToStringArray(formData.get("images"));
    for (const image of payload.images) {
      const url = new URL(image);
      if (url.protocol !== "https:") throw new Error("Las imágenes deben usar URLs HTTPS");
    }
  }
  if (formData.has("seoTitle") || formData.has("seoDescription")) {
    payload.seo = {
      title: String(formData.get("seoTitle") || `${name} | Cristal Sagrado`).trim(),
      description: String(formData.get("seoDescription") || payload.descriptionShort).trim()
    };
  }
  if (formData.has("currency")) payload.currency = "UYU";

  if (!existing?.createdAt) {
    payload.createdAt = now.toISOString();
  }

  return payload;
}

export function parseOptionalNumber(value, fallback = null) {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return isFiniteNumber(parsed) ? parsed : fallback;
}

export { slugifyServiceName };
