// Archivo: /admin/app.js
// RESPONSABILIDAD: Login, navegación y CMS de servicios en Firestore.
// El panel real sigue sin escrituras; la edición se prueba solo en emulador.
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
  getFirestore, doc, getDoc, collection, query, where,
  getDocs, connectFirestoreEmulator
} from "firebase/firestore";
import { connectAuthEmulator } from "firebase/auth";
import { firebaseConfig, ALLOWED_EMAILS } from "./config.js";
import { normalizeAdminEmail, adminAccess, authErrorMessage } from "./auth-access.js";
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
import { saveDraft, publishDraft, changePublication, reorderServices, restoreVersion, listHistory, loadDraft, discardDraft } from "./catalog-cms.js";

// [Bloque] Inicialización única de Firebase.
const emulatorParam = new URLSearchParams(location.search).get("emulator");
const emulatorMode = ["1", "2"].includes(emulatorParam) && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
const app  = initializeApp(emulatorMode ? { ...firebaseConfig, projectId: "demo-cristal-catalog", authDomain: "demo-cristal-catalog.firebaseapp.com" } : firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);
if (emulatorMode) {
  connectFirestoreEmulator(db, location.hostname, emulatorParam === "2" ? 18080 : 8080);
  connectAuthEmulator(auth, `http://${location.hostname}:${emulatorParam === "2" ? 19099 : 9099}`, { disableWarnings: true });
}
function requireCmsWrite() {
  if (!emulatorMode) throw new Error("Edición CMS deshabilitada fuera del entorno de desarrollo.");
}

// ===============================
// 2) ESTADO DE CATEGORÍA (declarado antes de cualquier uso)
// ===============================
// [Bloque] Determina la categoría activa desde la URL (?cat=roja|blanca|verde|negra) con 'roja' por defecto.
let CATEGORY = (new URLSearchParams(location.search).get("cat") || "roja").toLowerCase();
let publicManifest = null;
const productionPage = location.hostname === "cristal-sagrado.com" && !location.pathname.includes("/previews/");

// ===============================
// 3) SELECTORES DE UI
// ===============================
// [Bloque] Referencias a elementos del DOM usados por el panel.
const authOverlay   = document.getElementById("authOverlay");
const formLogin     = document.getElementById("formLogin");
const authMsg       = document.getElementById("authMsg");
const btnRetryAuth  = document.getElementById("btnRetryAuth");
const btnLogout     = document.getElementById("btnLogout");
const userEmail     = document.getElementById("userEmail");

const tabLinks      = document.querySelectorAll(".tablink");
const tabs          = document.querySelectorAll(".tab");

const formSettings  = document.getElementById("formSettings");
const settingsSaved = document.getElementById("settingsSaved");
if (formSettings) {
  const notice = document.createElement("p");
  notice.className = "diagnostics";
  notice.textContent = "La configuración general todavía no se incorpora al HTML público. Edición no disponible.";
  formSettings.prepend(notice);
  formSettings.querySelectorAll("input, textarea, select, button").forEach((control) => { control.disabled = true; });
}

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
const legacyPanel = document.querySelector(".legacy-diagnostics");
if (legacyPanel) legacyPanel.hidden = !emulatorMode;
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

// [Bloque] Helpers de formularios (mapeo por atributo name).
function getControl(form, name){ return form?.elements?.namedItem(name) ?? null; }
function setValue(ctrl, value){
  if (!ctrl) return;
  if (ctrl.type === "checkbox") ctrl.checked = Boolean(value);
  else if (ctrl.tagName === "TEXTAREA" && Array.isArray(value)) ctrl.value = stringArrayToLines(value);
  else ctrl.value = (value ?? "");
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
      history.replaceState(null, "", `?cat=${CATEGORY}${emulatorMode ? `&emulator=${emulatorParam}` : ""}`); // sincroniza URL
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
let authCheckId = 0;
let loginPending = false;
let checkingSession = false;
function updateLoginButton() {
  const submit = formLogin?.querySelector('[type="submit"]');
  if (submit) submit.disabled = loginPending || checkingSession;
}
function showLocked(message = "", canRetry = false) {
  document.body.classList.add("auth-locked");
  if (authOverlay) authOverlay.hidden = false;
  if (authMsg) authMsg.textContent = message;
  if (btnRetryAuth) btnRetryAuth.hidden = !canRetry;
  if (userEmail) userEmail.textContent = "";
}

async function checkAdminSession(user) {
  const checkId = ++authCheckId;
  if (!user) {
    checkingSession = false;
    updateLoginButton();
    showLocked(authMsg?.textContent || "");
    return;
  }
  checkingSession = true;
  updateLoginButton();
  showLocked("Verificando permisos…");
  try {
    // A fresh token picks up claims assigned since the previous session.
    const token = await getIdTokenResult(user, true);
    if (checkId !== authCheckId || auth.currentUser?.uid !== user.uid) return;
    const access = adminAccess(user, token.claims, ALLOWED_EMAILS, emulatorMode);
    if (access !== "allowed") {
      showLocked(access === "email-denied"
        ? "Este correo no está autorizado para el panel."
        : "Esta cuenta no tiene permiso de administración.");
      await signOut(auth);
      return;
    }
    if (authMsg) authMsg.textContent = "";
    if (btnRetryAuth) btnRetryAuth.hidden = true;
    if (userEmail) userEmail.textContent = user.email;
    if (authOverlay) authOverlay.hidden = true;
    document.body.classList.remove("auth-locked");
    await loadSettings();
    if (checkId !== authCheckId || auth.currentUser?.uid !== user.uid) return;
    await loadServices();
    if (checkId !== authCheckId || auth.currentUser?.uid !== user.uid) return;
    await loadDashboard();
    if (emulatorMode && new URLSearchParams(location.search).has("cat")) setActiveTab("tab-servicios");
  } catch (error) {
    if (checkId !== authCheckId) return;
    console.error("No se pudo validar la sesión administrativa", error?.code || error?.name);
    showLocked(error?.code === "auth/network-request-failed"
      ? "No se pudo verificar el permiso por un problema de conexión."
      : "No se pudo verificar el permiso de administración. Intenta de nuevo.", true);
  } finally {
    if (checkId === authCheckId) {
      checkingSession = false;
      updateLoginButton();
    }
  }
}

formLogin?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (loginPending || checkingSession) return;
  const data = new FormData(formLogin);
  const email = normalizeAdminEmail(data.get("email"));
  const password = data.get("password");
  loginPending = true;
  updateLoginButton();
  showLocked("Iniciando sesión…");
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    showLocked(authErrorMessage(err));
  } finally {
    loginPending = false;
    updateLoginButton();
  }
});

btnLogout?.addEventListener("click", async () => {
  ++authCheckId;
  checkingSession = true;
  updateLoginButton();
  showLocked();
  try { await signOut(auth); }
  catch {
    checkingSession = false;
    updateLoginButton();
    showLocked("No se pudo cerrar sesión. Intenta de nuevo.");
  }
});
btnRetryAuth?.addEventListener("click", () => checkAdminSession(auth.currentUser));

onAuthStateChanged(auth, checkAdminSession);

document.getElementById("dashboardWork")?.addEventListener("click", () => setActiveTab("tab-servicios"));
async function loadDashboard() {
  const summary = document.getElementById("dashboardSummary");
  const recent = document.getElementById("dashboardRecent");
  const sync = document.getElementById("dashboardSync");
  if (!summary || !recent || !sync) return;
  try {
    const response = await fetch(`${location.pathname.replace(/admin\/?$/, "")}catalog-revision.json?t=${Date.now()}`, { cache: "no-store" });
    publicManifest = response.ok ? await response.json() : null;
  } catch { publicManifest = null; }
  try {
    const services = (await getDocs(collection(db, "services"))).docs.map((item) => ({ id: item.id, ...item.data() }));
    const buildDate = publicManifest?.builtAt ? new Date(publicManifest.builtAt).toLocaleString("es-UY") : "sin fecha";
    const drafts = emulatorMode ? (await getDocs(collection(db, "serviceDrafts"))).docs : [];
    const published = services.filter((item) => item.active === true && item.status !== "archived");
    const archived = services.filter((item) => item.active === false);
    const counts = [
      ["Publicados", published.length],
      ["Borradores pendientes", drafts.length],
      ["Archivados o despublicados", archived.length],
      ...["roja", "blanca", "negra", "verde"].map((category) => [`Magia ${category}`, published.filter((item) => item.category === category).length])
    ];
    summary.replaceChildren(...counts.map(([label, count]) => {
      const card = document.createElement("div"); card.className = "card dashboard-stat";
      const number = document.createElement("strong"); number.textContent = String(count);
      const name = document.createElement("span"); name.textContent = label;
      card.append(number, name); return card;
    }));
    recent.replaceChildren(...services.filter((item) => item.updatedAt).sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,5).map((item) => {
      const li = document.createElement("li"); li.textContent = `${item.name} · ${new Date(item.updatedAt).toLocaleDateString("es-UY")}`; return li;
    }));
    const pending = publicManifest?.snapshotVersion === 2 ? published.filter((item) => (publicManifest.versions?.[item.id] || 0) < (item.version || 0)).length : null;
    sync.textContent = pending === null ? "No se puede verificar aún la revisión publicada." : pending ? `${pending} trabajo(s) con cambios pendientes. ${productionPage ? "Última versión pública válida" : "Último build local"}: ${buildDate}.` : `${productionPage ? "Catálogo publicado en la web" : "Catálogo presente en este build local"}. ${productionPage ? "Última versión pública válida" : "Build local"}: ${buildDate}.`;
    renderCachedServices();
  } catch (error) {
    summary.textContent = "No se pudieron consultar las cifras reales.";
    recent.textContent = "Sin datos verificables.";
    sync.textContent = publicManifest ? `${productionPage ? "Última versión pública válida" : "Build local"}: ${new Date(publicManifest.builtAt).toLocaleString("es-UY")}. Estado actual sin verificar.` : "Estado de publicación no verificable.";
    console.error(error);
  }
}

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
  if (settingsSaved) settingsSaved.textContent = "Configuración no disponible hasta integrarla con el build público.";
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
  const more = document.createElement("details");
  more.className = "item-more";
  const summary = document.createElement("summary");
  summary.textContent = "Más acciones";
  more.appendChild(summary);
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
    if (["edit", "publish"].includes(act)) actions.appendChild(button);
    else more.appendChild(button);
  });

  const view = document.createElement("a");
  view.className = "btn btn--ghost";
  view.dataset.act = "view";
  view.textContent = "Ver en la web";
  actions.append(view, more);

  li.append(main, actions);
  return li;
}

// [Bloque] Lista servicios de la categoría activa (order en cliente).
const serviceCache = new Map();
let serviceLoadGeneration = 0;
function normalizeSearch(value) { return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim(); }
async function loadServices(refresh = false) {
  if (!servicesList) return;
  const category = CATEGORY;
  const generation = ++serviceLoadGeneration;
  if (!refresh && serviceCache.has(category)) { renderCachedServices(); return; }
  renderServicesMessage("Cargando…", "muted");
  try {
    // Consulta sin orderBy para evitar índice compuesto: se ordena en cliente.
    const q = query(
      collection(db, "services"),
      where("category", "==", category)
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
        if (content?.category !== category) return;
        const found = items.find((item) => item.id === d.id);
        if (found) found.hasDraft = true;
        else items.push({ ...content, id: d.id, hasDraft: true, active: false, status: "draft" });
      });
    }

    // Ordena en memoria por 'order' asc (fallback a 0).
    items.sort((a,b) => (a.order ?? 0) - (b.order ?? 0));

    if (generation !== serviceLoadGeneration || category !== CATEGORY) return;
    serviceCache.set(category, items);
    renderCachedServices();
    if (refresh) await loadDashboard();
  } catch (err) {
    if (generation !== serviceLoadGeneration) return;
    console.error("Error listando servicios:", err);
    renderServicesMessage("Error al cargar servicios.", "error");
  }
}
function renderCachedServices() {
  const items = serviceCache.get(CATEGORY) || [];
  if (items.length === 0) {
      renderServicesMessage("No hay servicios en esta categoría.", "muted");
      return;
  }

    const frag = document.createDocumentFragment();
    const search = normalizeSearch(serviceSearch?.value);
    const statusFilter = serviceStatusFilter?.value || "all";
    for (const s of items.filter((item) => {
      const status = item.status || (item.active === false ? "unpublished" : "published");
      return (!search || normalizeSearch(`${item.name || item.title || ""} ${item.slug || ""}`).includes(search))
        && (statusFilter === "all" || statusFilter === status || (statusFilter === "draft" && item.hasDraft));
    })) {
      const li = createStaticServiceItemShell();
      li.dataset.id = s.id;
      li.draggable = s.status !== "draft";
      li.addEventListener("dragstart", (event) => { event.dataTransfer.setData("text/plain", s.id); });
      li.addEventListener("dragover", (event) => event.preventDefault());
      li.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = event.dataTransfer.getData("text/plain");
        if (from && from !== s.id) moveService(from, s.id);
      });

      li.querySelector(".item-title").textContent = s.title ?? s.name ?? "";
      const status = { published: "Publicado", unpublished: "Despublicado", archived: "Archivado", draft: "Borrador" }[s.status] || (s.active === false ? "Inactivo" : "Publicado");
      const webStatus = publicManifest?.snapshotVersion === 2 && s.status === "published" ? ((publicManifest.versions?.[s.id] || 0) >= (s.version || 0) ? (productionPage ? " · En la web" : " · En este build local") : " · Pendiente de build") : "";
      li.querySelector(".item-status").textContent = `${status}${webStatus} ${s.hasDraft ? "· Borrador pendiente" : ""} ${s.featured ? "· Destacado" : ""}`;
      li.querySelector(".item-desc").textContent = s.descriptionShort ?? s.description ?? "";
      li.querySelector(".item-meta").textContent = `${s.price == null ? "Precio a consultar" : `$${s.price} UYU`}`;
      const view = li.querySelector('[data-act="view"]');
      view.hidden = !s.active || !s.slug;
      if (!view.hidden) { view.href = `${location.pathname.replace(/admin\/?$/, "")}magia-${s.category}/${s.slug}/`; view.target = "_blank"; view.rel = "noopener"; }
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
    const count = document.getElementById("serviceResultCount");
    if (count) count.textContent = `${servicesList.querySelectorAll(".service-item").length} de ${items.length} trabajos`;
    if (!frag.childNodes.length && !servicesList.childNodes.length) renderServicesMessage("No hay coincidencias.", "muted");
}
serviceSearch?.addEventListener("input", renderCachedServices);
serviceStatusFilter?.addEventListener("change", renderCachedServices);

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
  editorDirty = false;
  setEditorTab("general");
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
    editorDirty = false;
    closeDialogSafe(serviceModal);
    await loadServices(true);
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
    await loadServices(true);
  } catch (err) { alert(err.message); }
}
btnPublishService?.addEventListener("click", () => publishService(formService?.dataset.id));
btnDiscardDraft?.addEventListener("click", () => discardServiceDraft(formService?.dataset.id));
async function discardServiceDraft(id) {
  if (!id || !confirm("¿Descartar este borrador? Se perderán los cambios no publicados.")) return;
  try { requireCmsWrite(); await discardDraft(db, id); closeDialogSafe(serviceModal); await loadServices(true); }
  catch (err) { alert(err.message); }
}
async function archiveService(id) {
  if (!confirm("¿Archivar este trabajo? Dejará de aparecer en el próximo build.")) return;
  try { requireCmsWrite(); await changePublication(db, id, "archived", auth.currentUser?.uid || ""); await loadServices(true); }
  catch (err) { alert(err.message); }
}
async function unpublishService(id) {
  if (!confirm("¿Despublicar este trabajo temporalmente? Dejará de aparecer en el próximo build.")) return;
  try { requireCmsWrite(); await changePublication(db, id, "unpublished", auth.currentUser?.uid || ""); await loadServices(true); }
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
    await loadServices(true);
    alert("Versión restaurada como borrador. Revisala y publicala cuando corresponda.");
  } catch (err) { alert(err.message); }
}
async function duplicateService(service) {
  try {
    requireCmsWrite();
    const id = doc(collection(db, "services")).id;
    await saveDraft(db, id, { ...service, id, name: `${service.name || service.title} (copia)`, slug: `${service.slug}-copia-${id.slice(0, 6).toLowerCase()}`, seo: { title: `${service.name || service.title} (copia) | Cristal Sagrado`, description: service.descriptionShort }, active: false, status: "draft", version: 0 });
    await loadServices(true);
  } catch (err) { alert(err.message); }
}

function updateServicePreview() {
  if (!previewFrame || !formService) return;
  previewFrame.textContent = "";
  previewFrame.classList.toggle("preview-mobile", previewMode?.value.startsWith("mobile"));
  const imageUrl = (getControl(formService, "images")?.value || "").split(/\r?\n/).map((line) => line.trim()).find(Boolean);
  if (imageUrl) {
    try {
      const parsed = new URL(imageUrl);
      if (parsed.protocol === "https:") {
        const image = document.createElement("img");
        image.src = parsed.href; image.alt = "Vista previa de la imagen principal"; image.loading = "lazy";
        image.style.cssText = "display:block;width:100%;max-height:240px;object-fit:cover;border-radius:8px;margin-bottom:12px";
        previewFrame.appendChild(image);
      }
    } catch { /* La validación del formulario indicará una URL inválida al guardar. */ }
  }
  const title = document.createElement("h4");
  title.textContent = getControl(formService, "name")?.value || "Nombre del trabajo";
  const desc = document.createElement("p");
  desc.textContent = getControl(formService, "descriptionShort")?.value || "Descripción breve";
  const price = document.createElement("strong");
  const raw = getControl(formService, "price")?.value;
  price.textContent = raw ? `$${raw} UYU` : "Precio a consultar";
  previewFrame.append(title, desc, price);
  if (previewMode?.value.endsWith("detail")) {
    const full = document.createElement("p");
    full.textContent = getControl(formService, "descriptionLong")?.value || "Descripción completa";
    previewFrame.appendChild(full);
  }
}
let editorDirty = false;
function setEditorTab(name) {
  formService?.querySelectorAll("[data-editor-tab]").forEach((part) => { part.hidden = part.dataset.editorTab !== name; });
  formService?.querySelectorAll("[data-editor-button]").forEach((button) => { button.setAttribute("aria-current", button.dataset.editorButton === name ? "page" : "false"); });
}
formService?.querySelectorAll("[data-editor-button]").forEach((button) => button.addEventListener("click", () => setEditorTab(button.dataset.editorButton)));
formService?.addEventListener("input", () => { editorDirty = true; updateServicePreview(); });
previewMode?.addEventListener("change", updateServicePreview);
window.addEventListener("beforeunload", (event) => { if (editorDirty && serviceModal?.open) event.preventDefault(); });
serviceModal?.addEventListener("cancel", (event) => { if (editorDirty && !confirm("Hay cambios sin guardar. ¿Cerrar igualmente?")) event.preventDefault(); else editorDirty = false; });
formService?.querySelector('button[value="cancel"]')?.addEventListener("click", (event) => { if (editorDirty && !confirm("Hay cambios sin guardar. ¿Cerrar igualmente?")) event.preventDefault(); else editorDirty = false; });

// [Bloque] Reordenar ↑/↓ dentro de la categoría activa (orden en cliente, sin índice).
async function moveService(id, targetId) {
  try {
    requireCmsWrite();
    const arr = (serviceCache.get(CATEGORY) || []).filter((item) => item.status !== "draft").slice();
    const from = arr.findIndex((item) => item.id === id);
    const to = arr.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    arr.splice(to, 0, arr.splice(from, 1)[0]);
    await reorderServices(db, arr.map((item) => item.id), CATEGORY, auth.currentUser?.uid || "");
    await loadServices(true);
  } catch (err) {
    alert(err.message);
  }
}
async function reorderSwapWithinCategory(id, delta) {
  const arr = (serviceCache.get(CATEGORY) || []).filter((item) => item.status !== "draft");
  const index = arr.findIndex((item) => item.id === id);
  if (index < 0 || index + delta < 0 || index + delta >= arr.length) return;
  await moveService(id, arr[index + delta].id);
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
btnCloseModal?.addEventListener("click", () => { if (!editorDirty || confirm("Hay cambios sin guardar. ¿Cerrar igualmente?")) { editorDirty = false; closeDialogSafe(serviceModal); } });
document.documentElement.dataset.adminReady = "true";
