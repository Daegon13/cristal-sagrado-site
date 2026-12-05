// Archivo: /admin/app.js
// RESPONSABILIDAD: Login, tabs y CRUD de Settings/Services en Firestore
// con soporte de CATEGORÍAS (?cat=roja|blanca) y CERO índices compuestos.
// Mantiene IDs del HTML del repo: authOverlay, formLogin, authMsg, btnLogout, userEmail,
// formSettings, settingsSaved, servicesList, btnNewService, serviceModal, formService, closeServiceModal.

// ===============================
// 1) IMPORTS + INIT FIREBASE
// ===============================
// [Bloque] Carga de SDK modular y configuración del proyecto.
import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, getIdTokenResult
} from "firebase/auth";
import {
  getFirestore, doc, getDoc, setDoc, collection, query, where,
  getDocs, connectFirestoreEmulator
} from "firebase/firestore";
import { connectAuthEmulator } from "firebase/auth";
import { firebaseConfig, ALLOWED_EMAILS } from "./config.js";
import {
  buildServiceWhatsappPreviewUrl,
  serviceFormDataToPayload,
  stringArrayToLines,
  slugifyServiceName
} from "./service-form-helpers.js";
import {
  analyzeLegacyService,
  summarizeLegacyAnalysis
} from "./legacy-service-backfill-helpers.js";
import { saveDraft, publishDraft, changePublication, restoreVersion, listHistory, loadDraft, discardDraft } from "./catalog-cms.js";

// [Bloque] Inicialización única de Firebase.
const emulatorMode = new URLSearchParams(location.search).get("emulator") === "1" && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
const app  = initializeApp(emulatorMode ? { ...firebaseConfig, projectId: "demo-cristal-catalog", authDomain: "demo-cristal-catalog.firebaseapp.com" } : firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);
if (emulatorMode) {
  connectFirestoreEmulator(db, location.hostname, 8080);
  connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true });
}
function requireCmsWrite() {
  if (!emulatorMode) throw new Error("Edición CMS deshabilitada fuera del entorno de desarrollo.");
}

// ===============================
// 2) ESTADO DE CATEGORÍA (declarado antes de cualquier uso)
// ===============================
// [Bloque] Determina la categoría activa desde la URL (?cat=roja|blanca|verde|negra) con 'roja' por defecto.
let CATEGORY = (new URLSearchParams(location.search).get("cat") || "roja").toLowerCase();

// [Bloque] Asegura que todo payload guardado lleve la categoría activa.
function ensureCategoryOnData(obj) {
  const data = { ...(obj || {}) };
  data.category = CATEGORY;
  return data;
}

// ===============================
// 3) SELECTORES DE UI
// ===============================
// [Bloque] Referencias a elementos del DOM usados por el panel.
const authOverlay   = document.getElementById("authOverlay");
const formLogin     = document.getElementById("formLogin");
const authMsg       = document.getElementById("authMsg");
const btnLogout     = document.getElementById("btnLogout");
const userEmail     = document.getElementById("userEmail");

const tabLinks      = document.querySelectorAll(".tablink");
const tabs          = document.querySelectorAll(".tab");

const formSettings  = document.getElementById("formSettings");
const settingsSaved = document.getElementById("settingsSaved");

const servicesList  = document.getElementById("servicesList");
const serviceSearch = document.getElementById("serviceSearch");
const serviceStatusFilter = document.getElementById("serviceStatusFilter");
const btnNewService = document.getElementById("btnNewService");
const serviceModal  = document.getElementById("serviceModal");
const formService   = document.getElementById("formService");
const btnPublishService = document.getElementById("btnPublishService");
const btnDiscardDraft = document.getElementById("btnDiscardDraft");
const previewFrame = document.getElementById("servicePreview");
const previewMode = document.getElementById("servicePreviewMode");
const btnCloseModal = document.getElementById("closeServiceModal");
const whatsappPreviewText = document.getElementById("whatsappPreviewText");
const whatsappPreviewLink = document.getElementById("whatsappPreviewLink");
const serviceDiagnostics = document.getElementById("serviceDiagnostics");
const btnAnalyzeLegacy = document.getElementById("btnAnalyzeLegacy");
const legacyDiagnosticStatus = document.getElementById("legacyDiagnosticStatus");
const legacyDiagnosticSummary = document.getElementById("legacyDiagnosticSummary");
const legacyDiagnosticList = document.getElementById("legacyDiagnosticList");
const legacyApplyResult = document.getElementById("legacyApplyResult");
let legacyAnalysisRows = [];

// ===============================
// 4) UTILIDADES DE UI
// ===============================
// [Bloque] Activación visual de tabs sin recargar.
function setActiveTab(tabId) {
  if (!tabs?.length) return;
  tabs.forEach(t => t.classList.toggle("active", t.id === tabId));
  tabLinks.forEach((link) => {
    const category = link.getAttribute("href")?.match(/cat=([a-z]+)/)?.[1];
    link.classList.toggle("active", link.dataset.tab === tabId && (!category || category === CATEGORY));
  });
}

// [Bloque] Notificación visual de guardado.
function toastSaved(el) {
  if (!el) return;
  el.textContent = "Guardado ✔";
  setTimeout(() => el.textContent = "", 1500);
}

// [Bloque] Helpers de formularios (mapeo por atributo name).
function getControl(form, name){ return form?.elements?.namedItem(name) ?? null; }
function setValue(ctrl, value){
  if (!ctrl) return;
  if (ctrl.type === "checkbox") ctrl.checked = Boolean(value);
  else if (ctrl.tagName === "TEXTAREA" && Array.isArray(value)) ctrl.value = stringArrayToLines(value);
  else ctrl.value = (value ?? "");
}
function getValue(ctrl){
  if (!ctrl) return undefined;
  if (ctrl.type === "checkbox") return Boolean(ctrl.checked);
  if (ctrl.type === "number")   return ctrl.value === "" ? null : Number(ctrl.value);
  return ctrl.value;
}

// [Bloque] Serializa TODOS los campos con name del form, añade updatedAt y category.
function formToPayload(form) {
  const payload = {};
  if (form) {
    Array.from(form.elements).forEach(el => {
      if (!el.name || el.name === "id") return; // id se gestiona aparte
      payload[el.name] = getValue(el);
    });
  }
  payload.updatedAt = new Date().toISOString();
  return ensureCategoryOnData(payload);
}

// [Bloque] Rellena un form con datos (propiedad === name).
function fillForm(form, data){
  if (!form) return;
  Array.from(form.elements).forEach(el => {
    if (!el.name) return;
    if (el.name === "seoTitle") setValue(el, data?.seo?.title);
    else if (el.name === "seoDescription") setValue(el, data?.seo?.description);
    else if (el.name === "active" && typeof data?.[el.name] === "undefined") {
      setValue(el, true);
    } else {
      setValue(el, data?.[el.name]);
    }
  });
}

// [Bloque] Open/Close <dialog> con fallback seguro.
function openDialogSafe(dlg){
  if (!dlg) return;
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "true");
}
function closeDialogSafe(dlg){
  if (!dlg) return;
  if (typeof dlg.close === "function") dlg.close();
  else dlg.removeAttribute("open");
}

// [Bloque] Ajusta el título del tab de servicios según la categoría activa.
function setServicesTitleIfPresent() {
  const h2  = document.querySelector('#tab-servicios h2');
  const alt = document.getElementById('servicesTitle');
  let label = "Magia roja"; // Valor predeterminado

  switch (CATEGORY) {
    case 'blanca':
      label = 'Magia blanca';
      break;
    case 'verde':
      label = 'Magia verde';
      break;
    case 'negra':
      label = 'Magia negra';
      break;
  }

  if (h2)  h2.textContent  = label;
  if (alt) alt.textContent = label;
}
setServicesTitleIfPresent();

// ===============================
// 5) NAVEGACIÓN (links de categoría y tabs)
// ===============================
// [Bloque] Intercepta solo los enlaces con ?cat= para SPA (sin recarga).
tabLinks.forEach(b => {
  b.addEventListener("click", (e) => {
    const href = b.getAttribute("href") || "";
    if (href.includes("?cat=")) {
      e.preventDefault();
      const newCat = (new URL(href, location.href).searchParams.get("cat") || "roja").toLowerCase();
      if (newCat !== CATEGORY) {
        CATEGORY = newCat;             // cambia estado
        setServicesTitleIfPresent();   // actualiza cabecera del tab
        loadServices();                // recarga lista filtrada
      }
      history.replaceState(null, "", `?cat=${CATEGORY}${emulatorMode ? "&emulator=1" : ""}`); // sincroniza URL
      setActiveTab("tab-servicios");   // enfoca el tab de servicios
      return;
    }
    // Comportamiento normal para tabs sin ?cat=
    setActiveTab(b.dataset.tab);
  });
});

// ===============================
// 6) AUTENTICACIÓN (login/logout + whitelist)
// ===============================
// [Bloque] Login por email/pass con whitelist de correos permitidos.
formLogin?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = new FormData(formLogin);
  const email = data.get("email");
  const password = data.get("password");
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (!emulatorMode && !ALLOWED_EMAILS.includes(cred.user.email)) {
      await signOut(auth);
      authMsg.textContent = "Este usuario no está autorizado para el panel.";
    }
  } catch (err) {
    console.error(err);
    authMsg.textContent = "Error de acceso. Verifica tus datos.";
  }
});

// [Bloque] Cierre de sesión.
btnLogout?.addEventListener("click", () => signOut(auth));

// [Bloque] Guardia de sesión y carga inicial.
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (authOverlay) authOverlay.style.display = "flex";
    return;
  }
  if (emulatorMode) {
    const token = await getIdTokenResult(user);
    if (token.claims.admin !== true) {
      if (authMsg) authMsg.textContent = "La cuenta de desarrollo no tiene permiso de administración.";
      await signOut(auth);
      return;
    }
  }
  if (authOverlay) authOverlay.style.display = "none";
  if (userEmail)   userEmail.textContent = user.email;

  await loadSettings();
  await loadServices();
  if (emulatorMode) setActiveTab("tab-servicios");
});

// ===============================
// 7) SETTINGS (site)
// ===============================
// [Bloque] Lectura de configuración global.
async function loadSettings(){
  try {
    const ref = doc(db, "settings", "site");
    const snap = await getDoc(ref);
    if (snap.exists()) fillForm(formSettings, snap.data());
  } catch (err) {
    console.error("Error cargando settings:", err);
  }
}

// [Bloque] Guardado de configuración global.
formSettings?.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    requireCmsWrite();
    const payload = formToPayload(formSettings);
    await setDoc(doc(db, "settings", "site"), payload, { merge: true });
    toastSaved(settingsSaved);
  } catch (err) {
    console.error("Error guardando settings:", err);
  }
});

// ===============================
// 8) SERVICES (CRUD por categoría, sin índices compuestos)
// ===============================
function renderServicesMessage(message, className = "muted") {
  if (!servicesList) return;
  servicesList.textContent = "";
  const li = document.createElement("li");
  li.className = className;
  li.textContent = message;
  servicesList.appendChild(li);
}

function createStaticServiceItemShell() {
  const li = document.createElement("li");
  li.className = "service-item";

  const main = document.createElement("div");
  main.className = "item-main";
  const head = document.createElement("div");
  head.className = "item-head";
  const title = document.createElement("strong");
  title.className = "item-title";
  const status = document.createElement("span");
  status.className = "muted item-status";
  const desc = document.createElement("p");
  desc.className = "item-desc";
  const meta = document.createElement("p");
  meta.className = "muted item-meta";
  head.append(title, status);
  main.append(head, desc, meta);

  const actions = document.createElement("div");
  actions.className = "item-actions";
  [
    ["up", "↑", "Subir", ""],
    ["down", "↓", "Bajar", ""],
    ["edit", "Editar", "", ""],
    ["publish", "Publicar", "", ""],
    ["history", "Historial", "", ""],
    ["discard", "Descartar borrador", "", ""],
    ["duplicate", "Duplicar", "", ""],
    ["unpublish", "Despublicar", "", ""],
    ["del", "Archivar", "", "danger"]
  ].forEach(([act, text, titleText, className]) => {
    const button = document.createElement("button");
    button.dataset.act = act;
    button.textContent = text;
    if (titleText) button.title = titleText;
    if (className) button.className = className;
    actions.appendChild(button);
  });

  li.append(main, actions);
  return li;
}

// [Bloque] Lista servicios de la categoría activa (order en cliente).
async function loadServices() {
  if (!servicesList) return;
  renderServicesMessage("Cargando…", "muted");
  try {
    // Consulta sin orderBy para evitar índice compuesto: se ordena en cliente.
    const q = query(
      collection(db, "services"),
      where("category", "==", CATEGORY)
    );
    const snap = await getDocs(q);

    // FASE 3B.2: se removió la migración automática histórica que intentaba etiquetar
    // huérfanos como `roja` cuando la categoría roja estaba vacía. El admin no debe
    // escribir documentos durante la carga; cualquier mantenimiento debe ser manual.

    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    if (emulatorMode) {
      const drafts = await getDocs(collection(db, "serviceDrafts"));
      drafts.forEach(d => {
        const content = d.data().content;
        if (content?.category !== CATEGORY) return;
        const found = items.find((item) => item.id === d.id);
        if (found) found.hasDraft = true;
        else items.push({ ...content, id: d.id, hasDraft: true, active: false, status: "draft" });
      });
    }

    // Ordena en memoria por 'order' asc (fallback a 0).
    items.sort((a,b) => (a.order ?? 0) - (b.order ?? 0));

    if (items.length === 0) {
      renderServicesMessage("No hay servicios en esta categoría.", "muted");
      return;
    }

    const frag = document.createDocumentFragment();
    const search = (serviceSearch?.value || "").trim().toLocaleLowerCase("es");
    const statusFilter = serviceStatusFilter?.value || "all";
    for (const s of items.filter((item) => {
      const status = item.status || (item.active === false ? "unpublished" : "published");
      return (!search || `${item.name || item.title || ""} ${item.slug || ""}`.toLocaleLowerCase("es").includes(search))
        && (statusFilter === "all" || statusFilter === status || (statusFilter === "draft" && item.hasDraft));
    })) {
      const li = createStaticServiceItemShell();
      li.dataset.id = s.id;

      li.querySelector(".item-title").textContent = s.title ?? s.name ?? "";
      const status = { published: "Publicado", unpublished: "Despublicado", archived: "Archivado", draft: "Borrador" }[s.status] || (s.active === false ? "Inactivo" : "Publicado");
      li.querySelector(".item-status").textContent = `#${s.order ?? 0} · ${status} ${s.hasDraft ? "· Borrador pendiente" : ""} · ${s.featured ? "Destacado" : "No destacado"}`;
      li.querySelector(".item-desc").textContent = s.descriptionShort ?? s.description ?? "";
      li.querySelector(".item-meta").textContent = `Categoría: ${s.category ?? CATEGORY} · Slug: ${s.slug || "sin slug"}`;
      li.querySelector('[data-act="edit"]')?.addEventListener("click", () => openEditService(s));
      li.querySelector('[data-act="publish"]')?.addEventListener("click", () => publishService(s.id));
      li.querySelector('[data-act="history"]')?.addEventListener("click", () => showHistory(s.id));
      li.querySelector('[data-act="discard"]')?.addEventListener("click", () => discardServiceDraft(s.id));
      li.querySelector('[data-act="duplicate"]')?.addEventListener("click", () => duplicateService(s));
      li.querySelector('[data-act="unpublish"]')?.addEventListener("click", () => unpublishService(s.id));
      li.querySelector('[data-act="del"]') ?.addEventListener("click", () => archiveService(s.id));
      li.querySelector('[data-act="up"]')  ?.addEventListener("click", () => reorderSwapWithinCategory(s.id, -1));
      li.querySelector('[data-act="down"]')?.addEventListener("click", () => reorderSwapWithinCategory(s.id, +1));
      for (const action of ["publish", "discard"]) li.querySelector(`[data-act="${action}"]`).hidden = !s.hasDraft;
      for (const action of ["unpublish", "del", "history"]) li.querySelector(`[data-act="${action}"]`).hidden = s.status === "draft" || (s.active === false && action !== "history");
      frag.appendChild(li);
    }
    servicesList.textContent = "";
    servicesList.appendChild(frag);
  } catch (err) {
    console.error("Error listando servicios:", err);
    renderServicesMessage("Error al cargar servicios.", "error");
  }
}
serviceSearch?.addEventListener("input", loadServices);
serviceStatusFilter?.addEventListener("change", loadServices);

// ===============================
// 8B) DIAGNÓSTICO LEGACY / BACKFILL MANUAL
// ===============================
function setLegacyStatus(message, className = "muted") {
  if (!legacyDiagnosticStatus) return;
  legacyDiagnosticStatus.className = className;
  legacyDiagnosticStatus.textContent = message;
}

function clearLegacyResults() {
  if (legacyDiagnosticSummary) legacyDiagnosticSummary.textContent = "";
  if (legacyDiagnosticList) legacyDiagnosticList.textContent = "";
  if (legacyApplyResult) legacyApplyResult.textContent = "";
}

function createLegacyRow(row) {
  const li = document.createElement("li");
  li.className = "legacy-row";

  const title = document.createElement("strong");
  title.textContent = row.name || row.title || "Servicio sin nombre";

  const meta = document.createElement("p");
  meta.className = "muted";
  meta.textContent = `Categoría: ${row.category || "sin categoría"} · ID: ${String(row.id).slice(0, 8)}`;

  const missing = document.createElement("p");
  missing.textContent = `Faltan: ${row.analysis.missingFields.join(", ") || "sin faltantes"}`;

  const proposed = document.createElement("p");
  const proposedFields = Object.keys(row.analysis.proposedPatch || {});
  proposed.textContent = `Cambios propuestos: ${proposedFields.join(", ") || "ninguno"}`;

  const safety = document.createElement("p");
  safety.className = row.analysis.safeToPatch ? "muted" : "diagnostics";
  safety.textContent = row.analysis.warnings.length
    ? `Warnings: ${row.analysis.warnings.join(" ")}`
    : (row.analysis.safeToPatch ? "Actualizable automáticamente." : "Sin cambios seguros pendientes.");

  li.append(title, meta, missing, proposed, safety);
  return li;
}

function renderLegacyAnalysis(rows) {
  const summary = summarizeLegacyAnalysis(rows.map((row) => row.analysis));
  if (legacyDiagnosticSummary) {
    legacyDiagnosticSummary.textContent = `Analizados: ${summary.totalAnalyzed}. Con cambios propuestos: ${summary.totalWithProposedChanges}. Con warnings: ${summary.totalWithWarnings}. Actualizables automáticamente: ${summary.totalSafeToPatch}. No se escribió nada todavía.`;
  }

  if (legacyDiagnosticList) {
    legacyDiagnosticList.textContent = "";
    const affected = rows.filter((row) => row.analysis.missingFields.length > 0 || row.analysis.warnings.length > 0);
    const frag = document.createDocumentFragment();
    affected.forEach((row) => frag.appendChild(createLegacyRow(row)));
    if (affected.length === 0) {
      const li = document.createElement("li");
      li.className = "muted";
      li.textContent = "No se detectaron servicios legacy con campos faltantes.";
      frag.appendChild(li);
    }
    legacyDiagnosticList.appendChild(frag);
  }

}

async function analyzeLegacyServices() {
  clearLegacyResults();
  setLegacyStatus("Analizando servicios legacy…");
  try {
    const snap = await getDocs(collection(db, "services"));
    legacyAnalysisRows = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      legacyAnalysisRows.push({ ...data, id: docSnap.id, analysis: analyzeLegacyService(data, docSnap.id) });
    });
    renderLegacyAnalysis(legacyAnalysisRows);
    setLegacyStatus("Análisis listo. Revisá la vista previa antes de aplicar defaults.");
  } catch (err) {
    console.error("Error analizando legacy:", err);
    setLegacyStatus("Error al analizar servicios legacy. Revisá la consola.", "error");
  }
}

btnAnalyzeLegacy?.addEventListener("click", analyzeLegacyServices);


// [Bloque] Nuevo servicio / Editar servicio (abre modal, precarga y setea category hidden).
btnNewService?.addEventListener("click", () => openEditService(null));
async function openEditService(service) {
  if (!formService || !serviceModal) return;
  formService.reset();
  formService.dataset.id = service?.id || "";
  formService.dataset.createdAt = service?.createdAt || "";
  formService.dataset.baseVersion = String(service?.version || 0);
  const modalTitle = document.getElementById("serviceModalTitle");
  if (modalTitle) modalTitle.textContent = service ? "Editar trabajo" : "Nuevo trabajo";

  const draft = service && emulatorMode ? await loadDraft(db, service.id) : null;
  if (service) fillForm(formService, draft?.content || service);
  else {
    setValue(getControl(formService, "active"), true);
    setValue(getControl(formService, "featured"), false);
    setValue(getControl(formService, "order"),  0);
  }

  // Campo oculto de categoría sincronizado
  let hidden = getControl(formService, "category");
  if (!hidden) {
    hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = "category";
    formService.appendChild(hidden);
  }
  hidden.value = CATEGORY;
  const slugControl = getControl(formService, "slug");
  if (slugControl) slugControl.readOnly = Boolean(service?.version || (service && service.status !== "draft"));
  if (btnPublishService) btnPublishService.hidden = !draft;
  if (btnDiscardDraft) btnDiscardDraft.hidden = !draft;

  updateSlugSuggestion();
  updateWhatsappPreview();
  updateServiceDiagnostics(service || {});
  updateServicePreview();
  openDialogSafe(serviceModal);
}

// [Bloque] Guardar (create/update) siempre con categoría actual.
formService?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!formService) return;

  const id = formService.dataset.id || doc(collection(db, "services")).id;
  const existing = formService.dataset.createdAt ? { createdAt: formService.dataset.createdAt } : null;
  try {
    requireCmsWrite();
    const data = serviceFormDataToPayload(new FormData(formService), { category: CATEGORY, existing });
    await saveDraft(db, id, data, { expectedVersion: Number(formService.dataset.baseVersion || 0) });
    closeDialogSafe(serviceModal);
    await loadServices();
    alert("Borrador guardado. El sitio público sigue mostrando la versión anterior hasta publicar.");
  } catch (err) {
    console.error("Error guardando servicio:", err);
    alert("Error al guardar. Revisa la consola.");
  }
});

async function publishService(id) {
  if (!confirm("¿Publicar este borrador? El catálogo se actualizará en el próximo build automático.")) return;
  try {
    requireCmsWrite();
    await publishDraft(db, id, auth.currentUser?.uid || "");
    await loadServices();
  } catch (err) { alert(err.message); }
}
btnPublishService?.addEventListener("click", () => publishService(formService?.dataset.id));
btnDiscardDraft?.addEventListener("click", () => discardServiceDraft(formService?.dataset.id));
async function discardServiceDraft(id) {
  if (!id || !confirm("¿Descartar este borrador? Se perderán los cambios no publicados.")) return;
  try { requireCmsWrite(); await discardDraft(db, id); closeDialogSafe(serviceModal); await loadServices(); }
  catch (err) { alert(err.message); }
}
async function archiveService(id) {
  if (!confirm("¿Archivar este trabajo? Dejará de aparecer en el próximo build.")) return;
  try { requireCmsWrite(); await changePublication(db, id, "archived", auth.currentUser?.uid || ""); await loadServices(); }
  catch (err) { alert(err.message); }
}
async function unpublishService(id) {
  if (!confirm("¿Despublicar este trabajo temporalmente? Dejará de aparecer en el próximo build.")) return;
  try { requireCmsWrite(); await changePublication(db, id, "unpublished", auth.currentUser?.uid || ""); await loadServices(); }
  catch (err) { alert(err.message); }
}
async function showHistory(id) {
  try {
    requireCmsWrite();
    const versions = await listHistory(db, id);
    const choice = prompt(`Versiones: ${versions.map((v) => v.version).join(", ")}. Escribí una versión para restaurarla como borrador (o cancelá).`);
    if (!choice) return;
    if (!versions.some((v) => String(v.version) === choice)) throw new Error("Versión desconocida");
    await restoreVersion(db, id, Number(choice), auth.currentUser?.uid || "");
    await loadServices();
    alert("Versión restaurada como borrador. Revisala y publicala cuando corresponda.");
  } catch (err) { alert(err.message); }
}
async function duplicateService(service) {
  try {
    requireCmsWrite();
    const id = doc(collection(db, "services")).id;
    await saveDraft(db, id, { ...service, id, name: `${service.name || service.title} (copia)`, slug: `${service.slug}-copia-${id.slice(0, 6).toLowerCase()}`, seo: { title: `${service.name || service.title} (copia) | Cristal Sagrado`, description: service.descriptionShort }, active: false, status: "draft", version: 0 });
    await loadServices();
  } catch (err) { alert(err.message); }
}

function updateServicePreview() {
  if (!previewFrame || !formService) return;
  previewFrame.textContent = "";
  previewFrame.classList.toggle("preview-mobile", previewMode?.value === "mobile");
  const title = document.createElement("h4");
  title.textContent = getControl(formService, "name")?.value || "Nombre del trabajo";
  const desc = document.createElement("p");
  desc.textContent = getControl(formService, "descriptionShort")?.value || "Descripción breve";
  const price = document.createElement("strong");
  const raw = getControl(formService, "price")?.value;
  price.textContent = raw ? `$${raw} UYU` : "Precio a consultar";
  previewFrame.append(title, desc, price);
}
formService?.addEventListener("input", updateServicePreview);
previewMode?.addEventListener("change", updateServicePreview);

// [Bloque] Reordenar ↑/↓ dentro de la categoría activa (orden en cliente, sin índice).
async function reorderSwapWithinCategory(id, delta, {
  collectionName = "services",
  orderField = "order"
} = {}) {
  try {
    requireCmsWrite();
    // Trae solo la categoría actual (sin orderBy).
    const q = query(
      collection(db, collectionName),
      where("category", "==", CATEGORY)
    );
    const snap = await getDocs(q);

    // Ordena en memoria por 'order'.
    const arr = [];
    snap.forEach(d => arr.push({ id: d.id, ...d.data(), order: d.data()?.[orderField] ?? 0 }));
    arr.sort((a,b) => (a.order ?? 0) - (b.order ?? 0));

    const idx = arr.findIndex(x => x.id === id);
    if (idx < 0) return;
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= arr.length) return;

    const a = arr[idx], b = arr[swapIdx];
    await saveDraft(db, a.id, { ...a, [orderField]: b.order });
    await saveDraft(db, b.id, { ...b, [orderField]: a.order });
    alert("Orden guardado en dos borradores. Publicá ambos para aplicar el intercambio.");

    await loadServices();
  } catch (err) {
    console.error("Error reordenando:", err);
  }
}


function updateSlugSuggestion() {
  const nameCtrl = getControl(formService, "name");
  const slugCtrl = getControl(formService, "slug");
  if (!nameCtrl || !slugCtrl || slugCtrl.value.trim()) return;
  slugCtrl.value = slugifyServiceName(nameCtrl.value);
}

function updateWhatsappPreview() {
  if (!formService || !whatsappPreviewText || !whatsappPreviewLink) return;
  const name = getControl(formService, "name")?.value || "";
  const ctaText = getControl(formService, "ctaText")?.value || "";
  const url = buildServiceWhatsappPreviewUrl({ name, ctaText });
  whatsappPreviewText.textContent = decodeURIComponent(url.split("text=")[1] || "");
  whatsappPreviewLink.href = url;
}

function updateServiceDiagnostics(service = {}) {
  if (!serviceDiagnostics) return;
  const warnings = [];
  if (typeof service.active === "undefined") warnings.push("Legacy: falta active. Al guardar quedará definido según el checkbox.");
  if (!service.slug) warnings.push("Recomendado: falta slug. Al guardar se usará el slug sugerido o uno generado desde el nombre.");
  if (!service.descriptionShort) warnings.push("Recomendado: falta descriptionShort para cards públicas v2.");
  serviceDiagnostics.textContent = warnings.join(" ");
  serviceDiagnostics.hidden = warnings.length === 0;
}

getControl(formService, "name")?.addEventListener("input", () => {
  updateSlugSuggestion();
  updateWhatsappPreview();
});
getControl(formService, "ctaText")?.addEventListener("input", updateWhatsappPreview);

// ===============================
// 9) CIERRE MODAL (botón ✖ del HTML)
// ===============================
// [Bloque] Cerrar el modal desde el botón de la X.
btnCloseModal?.addEventListener("click", () => closeDialogSafe(serviceModal));
