// Archivo: /assets/js/data.js
// RESPONSABILIDAD: Cargar y renderizar servicios por categoría (roja/blanca/negra/verde)
// + buscador en vivo, todo desde Firestore.
// Usa firebaseConfig desde /admin/config.js.
// Nota: sin orderBy en Firestore para evitar índices; se ordena en cliente por `order`.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";
import { getFirestore, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";
import { firebaseConfig } from "../../admin/config.js";
import { normalizeService, compareServicesForPublic } from "./service-helpers.js";
import { buildDirectServiceUrl } from "./whatsapp.js";
import { applyApprovedServiceCopy } from "./approved-copy.js";

// -------------------------
// BLOQUE: Inicialización Firebase
// -------------------------
const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// -------------------------
// BLOQUE: Estado en memoria (cache por categoría)
// -------------------------
const cache = {
  roja:   { items: [], lastFetch: 0 },
  blanca: { items: [], lastFetch: 0 },
  negra:  { items: [], lastFetch: 0 },
  verde:  { items: [], lastFetch: 0 }
};

// -------------------------
// BLOQUE: Utilidades
// -------------------------
function detectCategory(explicitCategory) {
  if (explicitCategory) return explicitCategory.toLowerCase();
  const fromAttr = document.body?.dataset?.pagecat;
  if (fromAttr) return fromAttr.toLowerCase();
  const p = location.pathname.toLowerCase();
  if (p.includes("magia-blanca")) return "blanca";
  if (p.includes("magia-roja"))   return "roja";
  if (p.includes("magia-negra"))  return "negra";
  if (p.includes("magia-verde"))  return "verde";
  return "roja";
}

function normalizeItems(snap) {
  const arr = [];
  snap.forEach(d => arr.push(applyApprovedServiceCopy(normalizeService(d.data(), d.id))));
  arr.sort(compareServicesForPublic);
  return arr;
}

// BLOQUE SEGURIDAD: helper para crear nodos de texto y evitar inyección HTML desde datos remotos.
function createTextElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}


function createWhatsappCta(text, ariaLabel) {
  const cta = createTextElement("a", "serv-cta", text);
  cta.href = `${document.documentElement.dataset.basePath || "/"}#formulario`;
  cta.dataset.whatsappTrigger = "";
  cta.setAttribute("aria-label", ariaLabel);
  return cta;
}

function createServiceSection(title, items, className) {
  if (!items.length) return null;

  const section = document.createElement("div");
  section.className = `serv-detail ${className}`;
  section.appendChild(createTextElement("h4", "serv-detail-title", title));

  const list = document.createElement("ul");
  list.className = "serv-detail-list";
  items.forEach((item) => {
    list.appendChild(createTextElement("li", "serv-detail-item", item));
  });
  section.appendChild(list);

  return section;
}

function appendIntentChips(card, intents) {
  if (!intents.length) return;

  const chips = document.createElement("ul");
  chips.className = "serv-intents";
  chips.setAttribute("aria-label", "Intenciones del servicio");
  intents.forEach((intent) => {
    chips.appendChild(createTextElement("li", "serv-intent-chip", intent));
  });
  card.appendChild(chips);
}

function createServiceCard(service) {
  const li = document.createElement("li");
  li.className = "serv-card";
  li.dataset.renderSource = "firestore";
  li.dataset.id = service.id;
  if (service.slug) li.dataset.slug = service.slug;
  li.dataset.category = service.category;

  const header = document.createElement("div");
  header.className = "serv-card-header";
  const title = document.createElement("h3");
  title.className = "serv-title";
  const titleLink = createTextElement("a", "", service.name);
  const basePath = document.documentElement.dataset.basePath || "/";
  titleLink.href = `${basePath.replace(/\/$/, "")}/magia-${service.category}/${service.slug}/`;
  title.appendChild(titleLink);
  header.appendChild(title);
  if (service.featured === true) {
    header.appendChild(createTextElement("span", "serv-featured-badge", "Destacado"));
  }
  li.appendChild(header);

  if (service.descriptionShort) {
    li.appendChild(createTextElement("p", "serv-desc", service.descriptionShort));
  }
  appendIntentChips(li, service.intent);

  const idealFor = createServiceSection("Ideal para", service.idealFor, "serv-ideal-for");
  if (idealFor) li.appendChild(idealFor);

  const footer = document.createElement("div");
  footer.className = "serv-card-footer";
  const meta = document.createElement("div");
  meta.className = "serv-meta";
  if (service.price !== null) {
    meta.appendChild(createTextElement("span", "serv-price", `$${service.price}`));
  }
  if (meta.childElementCount) footer.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "serv-actions";

  const serviceCta = createWhatsappCta(
    "Consultar este trabajo",
    `Consultar por WhatsApp sobre ${service.name}`
  );
  serviceCta.dataset.serviceName = service.name;
  serviceCta.dataset.serviceSlug = service.slug || "";
  serviceCta.dataset.category = service.category;
  serviceCta.dataset.ctaLocation = "service_card";
  const directHref = buildDirectServiceUrl(service.name);
  if (directHref) {
    serviceCta.href = directHref;
    delete serviceCta.dataset.whatsappTrigger;
    serviceCta.dataset.whatsappDirect = "";
  }
  actions.appendChild(serviceCta);

  const link = createTextElement("a", "serv-detail-link", "Ver descripción completa");
  const base = document.documentElement.dataset.basePath || "/";
  link.href = `${base.replace(/\/$/, "")}/magia-${service.category}/${service.slug}/`;
  link.dataset.ctaLocation = "service_landing";
  link.dataset.category = service.category;
  link.dataset.serviceSlug = service.slug;
  actions.appendChild(link);
  footer.appendChild(actions);
  li.appendChild(footer);

  return li;
}

function renderMessageWithWhatsapp(container, className, message) {
  container.innerHTML = "";
  const li = document.createElement("li");
  li.className = className;
  li.appendChild(createTextElement("p", "serv-state-message", message));
  li.appendChild(createWhatsappCta(
    "Consultar por WhatsApp",
    "Consultar por WhatsApp sobre esta categoría de servicios"
  ));
  li.querySelector("[data-whatsapp-trigger]").dataset.category = detectCategory();
  li.querySelector("[data-whatsapp-trigger]").dataset.ctaLocation = "contact_section";
  container.appendChild(li);
}

// -------------------------
// BLOQUE: Búsqueda en vivo (client-side)
// -------------------------
// - inputSelector: selector del <input> de búsqueda (opcional)
// - listSelector:  el UL/OL donde se renderizaron los servicios

// -------------------------
// BLOQUE: Render de servicios por categoría
// -------------------------
export async function renderServices(containerSelector = "#lista-servicios", category, options = {}) {
  const ul = document.querySelector(containerSelector);
  if (!ul) return;

  const cat = detectCategory(category);
  const hasStaticCards = Boolean(ul.querySelector(".serv-card"));

  try {
    const now = Date.now();
    const freshMs = 5 * 60 * 1000;
    let items = [];

    if (cache[cat] && (now - cache[cat].lastFetch) < freshMs && cache[cat].items.length) {
      items = cache[cat].items;
    } else {
      const q = query(
        collection(db, "services"),
        where("category", "==", cat),
        where("active", "==", true)
      );
      const snap = await getDocs(q);
      items = normalizeItems(snap);
      cache[cat] = { items, lastFetch: now };
    }

    if (!items.length) {
      if (hasStaticCards) return;
      renderMessageWithWhatsapp(
        ul,
        "serv-state serv-state-empty",
        "Por ahora no hay trabajos publicados en esta categoría. Podés contarme tu situación por WhatsApp para que te oriente."
      );
      return;
    }

    // BLOQUE SEGURIDAD: render por nodos DOM con textContent para evitar XSS (sin innerHTML con datos remotos).
    ul.innerHTML = "";
    items.forEach((s) => {
      ul.appendChild(createServiceCard(s));
    });

    if (options.searchSelector) document.querySelector(options.searchSelector)?.dispatchEvent(new Event("input"));
  } catch (err) {
    console.error("Error cargando servicios:", err);
    if (hasStaticCards) return;
    renderMessageWithWhatsapp(
      ul,
      "serv-state serv-state-error",
      "No pude cargar los trabajos en este momento. Podés contarme tu situación por WhatsApp."
    );
  }
}

// Nota FASE 1: no hay auto-inicialización global. Cada página de categoría llama
// explícitamente a renderServices() para evitar doble render y doble lectura Firestore.
