// Archivo: /admin/app.js
// RESPONSABILIDAD: Login, navegación y CMS de servicios en Firestore.
// La edición real requiere un manifiesto CMS v2 habilitado y permisos Firebase.
// Mantiene IDs del HTML del repo: authOverlay, formLogin, authMsg, btnLogout, userEmail,
// Mantiene los IDs estables de login, listado y formulario para no afectar el acceso.

// ===============================
// 1) IMPORTS + INIT FIREBASE
// ===============================
// [Bloque] Carga de SDK modular y configuración del proyecto.
import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, getIdTokenResult
} from "firebase/auth";
import {
  getFirestore, doc, collection, query, where,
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
import { saveDraft, publishDraft, changePublication, reorderServices, restoreVersion, listHistory, loadDraft, discardDraft } from "./catalog-cms.js";
import { setupAnalytics } from "./analytics-center.js";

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
let sessionAdminVerified = false;
const analytics = setupAnalytics(db, () => sessionAdminVerified && Boolean(auth.currentUser));
let adminOperationBusy = false;
async function runAdminAction(action) {
  if (adminOperationBusy) return;
  adminOperationBusy = true;
  updateCmsControls();
  try { await action(); }
  finally { adminOperationBusy = false; updateCmsControls(); }
}
function cmsWriteAvailable() {
  return sessionAdminVerified && Boolean(auth.currentUser) && (emulatorMode || (productionPage && publicManifest?.snapshotVersion === 2 && publicManifest?.cmsWritesEnabled === true));
}
function cmsUnavailableReason() {
  return "La edición estará disponible cuando el catálogo esté sincronizado y habilitado para administrar.";
}
function requireCmsWrite() {
  if (!cmsWriteAvailable()) throw new Error(cmsUnavailableReason());
}
function updateCmsControls() {
  const enabled = cmsWriteAvailable();
  const notice = document.getElementById("cmsAvailability");
  if (notice) notice.textContent = enabled ? "Podés guardar borradores y publicar cambios." : cmsUnavailableReason();
  for (const control of [btnNewService, formService?.querySelector('[type="submit"]'), btnPublishService, btnDiscardDraft]) {
    if (!control) continue;
    control.disabled = !enabled || adminOperationBusy;
    control.title = enabled ? "" : cmsUnavailableReason();
  }
  const draftOption = serviceStatusFilter?.querySelector('option[value="draft"]');
  if (draftOption) { draftOption.disabled = !enabled; draftOption.title = enabled ? "" : cmsUnavailableReason(); }
  servicesList?.querySelectorAll("button[data-act]:not([data-act='edit'])").forEach((button) => {
    button.disabled = !enabled || adminOperationBusy;
    button.title = enabled ? button.title : cmsUnavailableReason();
  });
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


// ===============================
// 4) UTILIDADES DE UI
// ===============================
// [Bloque] Activación visual de tabs sin recargar.
function setActiveTab(tabId, selectedCategory = null) {
  if (!tabs?.length) return;
  tabs.forEach(t => t.classList.toggle("active", t.id === tabId));
  tabLinks.forEach((link) => {
    const category = link.getAttribute("href")?.match(/cat=([a-z]+)/)?.[1];
    link.classList.toggle("active", link.dataset.tab === tabId && (category ? category === selectedCategory : tabId === "tab-home" || selectedCategory === null));
    if (link.classList.contains("active")) {
      link.setAttribute("aria-current", "page");
      if (tabId === "tab-analytics") link.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    else link.removeAttribute("aria-current");
  });
  if (tabId === "tab-analytics" && sessionAdminVerified) analytics.load();
}
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#icon-${name}`);
  svg.append(use);
  return svg;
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
  dlg.hidden = false;
  document.body.classList.add("editor-open");
  window.scrollTo(0, 0);
}
function closeDialogSafe(dlg){
  if (!dlg) return;
  dlg.hidden = true;
  document.body.classList.remove("editor-open");
  const url = new URL(location.href);
  url.searchParams.delete("edit");
  history.replaceState(null, "", url);
}
function notify(message, error = false) {
  const toast = document.getElementById("adminToast");
  if (!toast) return;
  toast.hidden = false;
  toast.classList.toggle("error", error);
  toast.setAttribute("role", error ? "alert" : "status");
  toast.textContent = message;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { toast.hidden = true; }, 6500);
}
function cmsErrorMessage(error) {
  if (error?.code === "permission-denied") return "Tu cuenta no tiene permiso para completar esta acción. Volvé a entrar y, si persiste, avisá al administrador.";
  if (error?.code === "unavailable" || error?.code === "auth/network-request-failed") return "No hay conexión con el catálogo. Revisá la red y volvé a intentar.";
  return error?.message || "No se pudo completar la acción. Intentá de nuevo.";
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
      setActiveTab("tab-servicios", CATEGORY);   // enfoca la categoría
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
  sessionAdminVerified = false;
  analytics.clear();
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
    sessionAdminVerified = true;
    await loadDashboard();
    analytics.load("days7", true);
    if (checkId !== authCheckId || auth.currentUser?.uid !== user.uid) return;
    await loadServices();
    if (checkId !== authCheckId || auth.currentUser?.uid !== user.uid) return;
    updateCmsControls();
    if (new URLSearchParams(location.search).has("cat")) setActiveTab("tab-servicios", CATEGORY);
    const editId = new URLSearchParams(location.search).get("edit");
    if (editId) {
      const service = (serviceCache.get(CATEGORY) || []).find((item) => item.id === editId);
      if (service || editId === "new") await openEditService(service || null, false);
    }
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

// El cron de Pages puede terminar mientras el panel sigue abierto.
setInterval(async () => {
  if (!sessionAdminVerified || document.hidden || !productionPage) return;
  try {
    const response = await fetch(`${location.pathname.replace(/admin\/?$/, "")}catalog-revision.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const manifest = await response.json();
    if (manifest.snapshotVersion !== publicManifest?.snapshotVersion || manifest.revision !== publicManifest?.revision || manifest.cmsWritesEnabled !== publicManifest?.cmsWritesEnabled) await loadDashboard();
  } catch { /* La próxima revisión volverá a intentarlo. */ }
}, 60_000);

document.getElementById("dashboardWork")?.addEventListener("click", () => setActiveTab("tab-servicios"));
document.getElementById("analyticsHomeOpen")?.addEventListener("click", () => setActiveTab("tab-analytics"));
document.querySelectorAll("[data-dashboard-category]").forEach((button) => button.addEventListener("click", () => {
  CATEGORY = button.dataset.dashboardCategory;
  setServicesTitleIfPresent();
  loadServices();
  const url = new URL(location.href);
  url.searchParams.set("cat", CATEGORY);
  history.replaceState(null, "", url);
  setActiveTab("tab-servicios", CATEGORY);
}));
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
    const drafts = cmsWriteAvailable() ? (await getDocs(collection(db, "serviceDrafts"))).docs : null;
    const published = services.filter((item) => item.active === true && item.status !== "archived");
    const archived = services.filter((item) => item.active === false);
    const counts = [
      ["Publicados", published.length],
      ["Borradores pendientes", drafts?.length ?? "—"],
      ["Archivados o despublicados", archived.length],
      ...["roja", "blanca", "negra", "verde"].map((category) => [`Magia ${category}`, published.filter((item) => item.category === category).length])
    ];
    summary.replaceChildren(...counts.map(([label, count], index) => {
      const card = document.createElement("div"); card.className = "card dashboard-stat";
      const number = document.createElement("strong"); number.textContent = String(count);
      const name = document.createElement("span"); name.textContent = label;
      card.append(icon(index < 3 ? "work" : ["red", "white", "black", "green"][index - 3]), number, name); return card;
    }));
    recent.replaceChildren(...services.filter((item) => item.updatedAt).sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,5).map((item) => {
      const li = document.createElement("li"); li.textContent = `${item.name} · ${new Date(item.updatedAt).toLocaleDateString("es-UY")}`; return li;
    }));
    const visibleIds = new Set(publicManifest?.activeIds || Object.keys(publicManifest?.versions || {}));
    const pending = publicManifest?.snapshotVersion === 2 ? services.filter((item) => item.status === "published" ? !visibleIds.has(item.id) || (publicManifest.versions?.[item.id] || 0) < (item.version || 0) : visibleIds.has(item.id)).length : null;
    sync.dataset.state = pending === null ? "unknown" : pending ? "pending" : "synced";
    sync.textContent = pending === null ? "La web todavía muestra la versión anterior del catálogo." : pending ? `${pending} trabajo(s) con cambios publicados, esperando que se actualice la web. Última actualización comprobada: ${buildDate}.` : `Los cambios ya están visibles ${productionPage ? "para tus clientes" : "en esta revisión local"}. Última actualización comprobada: ${buildDate}.`;
    renderCachedServices();
    updateCmsControls();
  } catch (error) {
    sync.dataset.state = "unknown";
    summary.textContent = "No se pudieron consultar las cifras reales.";
    recent.textContent = "Sin datos verificables.";
    sync.textContent = publicManifest ? `${productionPage ? "Última versión pública válida" : "Build local"}: ${new Date(publicManifest.builtAt).toLocaleString("es-UY")}. Estado actual sin verificar.` : "Estado de publicación no verificable.";
    console.error(error);
  }
}

// ===============================
// 8) SERVICES (CRUD por categoría, sin índices compuestos)
// ===============================
function renderServicesMessage(message, className = "muted") {
  if (!servicesList) return;
  servicesList.textContent = "";
  const li = document.createElement("li");
  li.className = `service-message ${className}`;
  if (message.startsWith("Cargando")) li.setAttribute("aria-busy", "true");
  li.textContent = message;
  servicesList.appendChild(li);
}

function createStaticServiceItemShell() {
  const li = document.createElement("li");
  li.className = "service-item";

  const main = document.createElement("div");
  main.className = "item-main";
  const image = document.createElement("img");
  image.className = "item-image";
  image.alt = "";
  image.loading = "lazy";
  image.hidden = true;
  const head = document.createElement("div");
  head.className = "item-head";
  const title = document.createElement("strong");
  title.className = "item-title";
  const status = document.createElement("span");
  status.className = "muted item-status";
  const webState = document.createElement("span");
  webState.className = "item-web-state";
  const draftState = document.createElement("span");
  draftState.className = "item-draft-state";
  const featuredState = document.createElement("span");
  featuredState.className = "item-featured-state";
  const category = document.createElement("span");
  category.className = "muted item-category";
  const desc = document.createElement("p");
  desc.className = "item-desc";
  const meta = document.createElement("p");
  meta.className = "muted item-meta";
  head.append(title, category, status, webState, draftState, featuredState);
  main.append(head, desc, meta);

  const actions = document.createElement("div");
  actions.className = "item-actions";
  const more = document.createElement("details");
  more.className = "item-more";
  const summary = document.createElement("summary");
  summary.append(icon("more"));
  summary.addEventListener("click", () => {
    document.querySelectorAll(".item-more[open]").forEach((menu) => { if (menu !== more) menu.open = false; });
  });
  summary.setAttribute("aria-label", "Más opciones del trabajo");
  summary.title = "Más opciones";
  more.appendChild(summary);
  const moreMenu = document.createElement("div");
  moreMenu.className = "item-more-menu";
  more.appendChild(moreMenu);
  [
    ["up", "↑", "Subir", ""],
    ["down", "↓", "Bajar", ""],
    ["edit", "Editar", "", ""],
    ["publish", "Publicar", "", ""],
    ["history", "Historial", "", ""],
    ["discard", "Descartar borrador", "", ""],
    ["duplicate", "Duplicar", "", ""],
    ["restore", "Volver a publicar", "", ""],
    ["unpublish", "Despublicar", "", ""],
    ["del", "Archivar", "", "danger"]
  ].forEach(([act, text, titleText, className]) => {
    const button = document.createElement("button");
    button.dataset.act = act;
    if (act === "edit" || act === "publish") button.append(icon(act === "edit" ? "edit" : "publish"));
    button.append(document.createTextNode(text));
    if (titleText) button.title = titleText;
    if (className) button.className = className;
    if (act === "edit") actions.appendChild(button);
    else moreMenu.appendChild(button);
  });

  const view = document.createElement("a");
  view.className = "btn btn--ghost";
  view.dataset.act = "view";
  view.append(icon("web"), document.createTextNode("Ver en mi web ↗"));
  actions.append(view, more);

  li.append(image, main, actions);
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
    if (cmsWriteAvailable()) {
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
      li.dataset.status = s.status || (s.active === false ? "unpublished" : "published");
      li.draggable = cmsWriteAvailable() && s.status !== "draft";
      li.addEventListener("dragstart", (event) => { event.dataTransfer.setData("text/plain", s.id); });
      li.addEventListener("dragover", (event) => event.preventDefault());
      li.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = event.dataTransfer.getData("text/plain");
        if (from && from !== s.id) runAdminAction(() => moveService(from, s.id));
      });

      li.querySelector(".item-title").textContent = s.name ?? s.title ?? "";
      li.querySelector(".item-category").textContent = `Magia ${s.category}`;
      const image = li.querySelector(".item-image");
      if (s.images?.[0] && /^https:\/\//.test(s.images[0])) { image.src = s.images[0]; image.alt = s.name || "Imagen del trabajo"; image.hidden = false; }
      const status = { published: "Publicado", unpublished: "Despublicado", archived: "Archivado", draft: "Borrador" }[s.status] || (s.active === false ? "Inactivo" : "Publicado");
      const visibleIds = new Set(publicManifest?.activeIds || Object.keys(publicManifest?.versions || {}));
      const webStatus = publicManifest?.snapshotVersion !== 2 || s.status === "draft" ? "" : s.status === "published"
        ? visibleIds.has(s.id) && (publicManifest.versions?.[s.id] || 0) >= (s.version || 0)
          ? (productionPage ? " · En la web" : " · En esta revisión local")
          : " · Esperando actualización"
        : visibleIds.has(s.id) ? " · Aún visible en la web" : " · Fuera de la web";
      li.querySelector(".item-status").textContent = status;
      const webBadge = li.querySelector(".item-web-state");
      webBadge.textContent = webStatus.replace(/^\s*·\s*/, "");
      webBadge.hidden = !webBadge.textContent;
      webBadge.dataset.state = webStatus.includes("Esperando") || webStatus.includes("Aún") ? "pending" : "synced";
      const draftBadge = li.querySelector(".item-draft-state");
      draftBadge.textContent = s.hasDraft ? "Borrador pendiente" : "";
      draftBadge.hidden = !s.hasDraft;
      const featuredBadge = li.querySelector(".item-featured-state");
      featuredBadge.textContent = s.featured ? "Destacado" : "";
      featuredBadge.hidden = !s.featured;
      li.querySelector(".item-desc").textContent = s.descriptionShort ?? s.description ?? "";
      li.querySelector(".item-meta").textContent = `${s.price == null ? "Precio a consultar" : `$${s.price} UYU`}`;
      const view = li.querySelector('[data-act="view"]');
      view.hidden = !s.slug || !(publicManifest?.activeIds || Object.keys(publicManifest?.versions || {})).includes(s.id);
      if (!view.hidden) { view.href = `${location.pathname.replace(/admin\/?$/, "")}magia-${s.category}/${s.slug}/`; view.target = "_blank"; view.rel = "noopener"; }
      li.querySelector('[data-act="edit"]')?.addEventListener("click", () => openEditService(s));
      const actions = {
        publish: () => publishService(s.id), history: () => showHistory(s.id),
        discard: () => discardServiceDraft(s.id), duplicate: () => duplicateService(s),
        unpublish: () => unpublishService(s.id), restore: () => republishService(s),
        del: () => archiveService(s.id), up: () => reorderSwapWithinCategory(s.id, -1),
        down: () => reorderSwapWithinCategory(s.id, +1)
      };
      for (const [act, action] of Object.entries(actions)) li.querySelector(`[data-act="${act}"]`)?.addEventListener("click", () => {
        li.querySelector(".item-more").open = false;
        li.querySelector(".item-more summary")?.focus();
        runAdminAction(action);
      });
      for (const action of ["publish", "discard"]) li.querySelector(`[data-act="${action}"]`).hidden = !s.hasDraft;
      for (const action of ["unpublish", "del", "history"]) li.querySelector(`[data-act="${action}"]`).hidden = s.status === "draft" || (s.active === false && action !== "history");
      li.querySelector('[data-act="restore"]').hidden = s.status === "draft" || s.active !== false || s.hasDraft;
      const ordered = items.filter((item) => item.status !== "draft");
      const position = ordered.findIndex((item) => item.id === s.id);
      li.querySelector('[data-act="up"]').hidden = position <= 0;
      li.querySelector('[data-act="down"]').hidden = position < 0 || position === ordered.length - 1;
      frag.appendChild(li);
    }
    servicesList.textContent = "";
    servicesList.appendChild(frag);
    updateCmsControls();
    const count = document.getElementById("serviceResultCount");
    if (count) count.textContent = `${servicesList.querySelectorAll(".service-item").length} de ${items.length} trabajos`;
    if (!frag.childNodes.length && !servicesList.childNodes.length) renderServicesMessage("No hay coincidencias.", "muted");
}
serviceSearch?.addEventListener("input", renderCachedServices);
serviceStatusFilter?.addEventListener("change", renderCachedServices);
document.addEventListener("click", (event) => {
  document.querySelectorAll(".item-more[open]").forEach((menu) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const menus = document.querySelectorAll(".item-more[open]");
  if (!menus.length) return;
  menus.forEach((menu) => { menu.open = false; menu.querySelector("summary")?.focus(); });
  event.preventDefault();
});

// [Bloque] Nuevo servicio / Editar servicio (abre modal, precarga y setea category hidden).
btnNewService?.addEventListener("click", () => openEditService(null));
let previewService = null;
async function openEditService(service, navigate = true) {
  if (!formService || !serviceModal) return;
  previewService = service || null;
  formService.reset();
  formService.dataset.id = service?.id || "";
  formService.dataset.createdAt = service?.createdAt || "";
  formService.dataset.baseVersion = String(service?.version || 0);
  const modalTitle = document.getElementById("serviceModalTitle");
  if (modalTitle) modalTitle.textContent = service ? `Editar: ${service.name || service.title || "Trabajo"}` : "Nuevo trabajo";

  const draft = service && cmsWriteAvailable() ? await loadDraft(db, service.id) : null;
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
  updateServicePreview(true);
  editorDirty = false;
  openDialogSafe(serviceModal);
  if (navigate) {
    const url = new URL(location.href);
    url.searchParams.set("cat", CATEGORY);
    url.searchParams.set("edit", service?.id || "new");
    history.pushState(null, "", url);
  }
  updateCmsControls();
}

// [Bloque] Guardar (create/update) siempre con categoría actual.
formService?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!formService || adminOperationBusy) return;
  adminOperationBusy = true;
  updateCmsControls();

  const id = formService.dataset.id || doc(collection(db, "services")).id;
  const existing = formService.dataset.createdAt ? { createdAt: formService.dataset.createdAt } : null;
  try {
    requireCmsWrite();
    const data = serviceFormDataToPayload(new FormData(formService), { category: CATEGORY, existing });
    await saveDraft(db, id, data, { expectedVersion: Number(formService.dataset.baseVersion || 0) });
    editorDirty = false;
    formService.dataset.id = id;
    btnPublishService.hidden = false;
    await loadServices(true);
    notify("Tus cambios están guardados como borrador. La web sigue igual hasta que publiques.");
  } catch (err) {
    console.error("Error guardando servicio:", err);
    notify(cmsErrorMessage(err), true);
  } finally { adminOperationBusy = false; updateCmsControls(); }
});

async function publishService(id) {
  if (editorDirty && !serviceModal.hidden) { notify("Guardá el borrador antes de publicarlo.", true); return; }
  if (!confirm("¿Publicar este borrador? La web se actualizará automáticamente.")) return;
  try {
    requireCmsWrite();
    await publishDraft(db, id, auth.currentUser?.uid || "");
    closeDialogSafe(serviceModal);
    await loadServices(true);
    notify("Cambios publicados. Esperando que se actualice la web.");
  } catch (err) { notify(cmsErrorMessage(err), true); }
}
btnPublishService?.addEventListener("click", () => runAdminAction(() => publishService(formService?.dataset.id)));
btnDiscardDraft?.addEventListener("click", () => runAdminAction(() => discardServiceDraft(formService?.dataset.id)));
async function discardServiceDraft(id) {
  if (!id || !confirm("¿Descartar este borrador? Se perderán los cambios no publicados.")) return;
  try { requireCmsWrite(); await discardDraft(db, id); closeDialogSafe(serviceModal); await loadServices(true); }
  catch (err) { notify(cmsErrorMessage(err), true); }
}
async function archiveService(id) {
  if (!confirm("¿Archivar este trabajo? Dejará de aparecer en la próxima actualización de la web.")) return;
  try { requireCmsWrite(); await changePublication(db, id, "archived", auth.currentUser?.uid || ""); await loadServices(true); }
  catch (err) { notify(cmsErrorMessage(err), true); }
}
async function unpublishService(id) {
  if (!confirm("¿Despublicar este trabajo temporalmente? Dejará de aparecer en la próxima actualización de la web.")) return;
  try { requireCmsWrite(); await changePublication(db, id, "unpublished", auth.currentUser?.uid || ""); await loadServices(true); }
  catch (err) { notify(cmsErrorMessage(err), true); }
}
async function republishService(service) {
  if (!confirm("¿Volver a publicar este trabajo? Aparecerá en la próxima actualización de la web.")) return;
  try {
    requireCmsWrite();
    await saveDraft(db, service.id, service, { expectedVersion: service.version });
    await publishDraft(db, service.id, auth.currentUser?.uid || "");
    await loadServices(true);
    notify("Trabajo publicado. Esperando que se actualice la web.");
  } catch (err) { notify(cmsErrorMessage(err), true); }
}
async function showHistory(id) {
  try {
    requireCmsWrite();
    const versions = await listHistory(db, id);
    if (!versions.length) { notify("No hay versiones anteriores disponibles."); return; }
    const choice = await new Promise((resolve) => {
      const dialog = document.getElementById("historyDialog");
      const select = document.getElementById("historyVersion");
      select.replaceChildren(...versions.map((item) => { const option = document.createElement("option"); option.value = String(item.version); option.textContent = `Versión ${item.version} · ${new Date(item.at).toLocaleDateString("es-UY")}`; return option; }));
      dialog.addEventListener("close", () => resolve(dialog.returnValue === "restore" ? Number(select.value) : null), { once: true });
      dialog.showModal();
    });
    if (choice === null) return;
    await restoreVersion(db, id, choice, auth.currentUser?.uid || "");
    await loadServices(true);
    notify("Versión restaurada como borrador. Revisala y publicala cuando corresponda.");
  } catch (err) { notify(cmsErrorMessage(err), true); }
}
async function duplicateService(service) {
  try {
    requireCmsWrite();
    const id = doc(collection(db, "services")).id;
    await saveDraft(db, id, { ...service, id, name: `${service.name || service.title} (copia)`, slug: `${service.slug}-copia-${id.slice(0, 6).toLowerCase()}`, seo: { title: `${service.name || service.title} (copia) | Cristal Sagrado`, description: service.descriptionShort }, active: false, status: "draft", version: 0 });
    await loadServices(true);
  } catch (err) { notify(cmsErrorMessage(err), true); }
}

function updateServicePreview(forceReload = false) {
  if (!previewFrame || !formService) return;
  const frame = window.document.getElementById("servicePreviewFrame");
  if (!frame) return;
  const mode = previewMode?.value || "mobile-card";
  const detail = mode.endsWith("detail");
  previewFrame.classList.toggle("preview-mobile", mode.startsWith("mobile"));
  const fallback = previewService || (serviceCache.get(CATEGORY) || []).find((item) => item.slug && item.active);
  const root = location.pathname.replace(/admin\/?$/, "");
  const url = fallback ? `${root}magia-${fallback.category}/${fallback.slug}/` : `${root}magia-${CATEGORY}/`;
  const target = detail ? url : `${root}magia-${CATEGORY}/`;
  if (forceReload || frame.dataset.target !== target) {
    frame.dataset.target = target;
    frame.onload = () => updateServicePreview();
    frame.src = target;
    return;
  }
  const frameDoc = frame.contentDocument;
  if (!frameDoc?.body) return;
  if (!frameDoc.getElementById("cms-preview-style")) {
    const style = frameDoc.createElement("style");
    style.id = "cms-preview-style";
    style.textContent = "html,body{overflow:hidden!important}body>:not(main){display:none!important}a,button,input{pointer-events:none!important}.category-page>h1,.category-page>.section-intro,.category-page>.search-label,.category-page>#buscador-servicios{display:none!important}.category-page{min-height:0!important;padding-block:0!important}.serv-card:not([data-preview-target]){display:none!important}.serv-list{display:block!important}.serv-card{max-width:100%!important}";
    frameDoc.head.appendChild(style);
  }
  const currentToggle = window.document.getElementById("previewCurrent");
  if (currentToggle) { currentToggle.disabled = !previewService; currentToggle.title = previewService ? "" : "Este trabajo todavía no está en la web"; }
  const compareCurrent = currentToggle?.checked && previewService;
  const name = getControl(formService, "name")?.value || "Nombre del trabajo";
  const description = getControl(formService, "descriptionShort")?.value || "Descripción que aparece en el catálogo";
  const price = getControl(formService, "price")?.value;
  const lines = (field) => (getControl(formService, field)?.value || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  const images = lines("images").filter((value) => { try { return new URL(value).protocol === "https:"; } catch { return false; } });
  const setText = (selector, value, scope = frameDoc) => { const node = scope.querySelector(selector); if (node) node.textContent = value; };
  const setList = (selector, values, scope = frameDoc) => {
    const list = scope.querySelector(selector);
    if (!list) return;
    const tag = list.firstElementChild?.tagName || "LI";
    const className = list.firstElementChild?.className || "";
    list.replaceChildren(...values.map((value) => { const item = frameDoc.createElement(tag); item.className = className; item.textContent = value; return item; }));
    const section = list.closest(".serv-detail, section");
    if (section) section.hidden = values.length === 0;
  };
  const ensureChips = (scope, className, values) => {
    let list = scope.querySelector(`.${className}`);
    if (!list && values.length) {
      list = frameDoc.createElement("ul");
      list.className = className;
      const anchor = scope.querySelector(".serv-desc, .seo-page__intro");
      anchor?.after(list);
    }
    if (list) {
      list.replaceChildren(...values.map((value) => { const item = frameDoc.createElement("li"); item.className = "serv-intent-chip"; item.textContent = value; return item; }));
      list.hidden = values.length === 0;
    }
  };
  const ensureDetailList = (key, title, values) => {
    let section = frameDoc.querySelector(`.seo-page section[aria-labelledby='${key}']`);
    if (!section && values.length) {
      section = frameDoc.createElement("section");
      section.setAttribute("aria-labelledby", key);
      const heading = frameDoc.createElement("h2"); heading.id = key; heading.textContent = title;
      section.append(heading, frameDoc.createElement("ul"));
      frameDoc.querySelector(".seo-page section[aria-labelledby='datos']")?.before(section);
    }
    if (section) setList("ul", values, section);
  };
  if (detail) {
    if (!compareCurrent) {
      setText(".seo-page h1", name);
      setText(".seo-lead", description);
      setText(".seo-service-copy p", getControl(formService, "descriptionLong")?.value || "");
      setText(".seo-page dl dd", price ? `$${price}` : "Precio a consultar");
      ensureDetailList("cuando", "Ideal para", lines("idealFor"));
      ensureDetailList("beneficios", "Características y finalidades simbólicas", lines("benefits"));
      ensureDetailList("intenciones", "Intenciones", lines("intent"));
      ensureDetailList("limites", "No orientado a", lines("notFor"));
      ensureChips(frameDoc.querySelector(".seo-page") || frameDoc.body, "serv-tags", lines("tags"));
      const mainImage = frameDoc.querySelector(".seo-page > img");
      if (mainImage && images[0]) { mainImage.src = images[0]; mainImage.alt = name; }
      else if (mainImage) mainImage.hidden = true;
      else if (images[0]) { const image = frameDoc.createElement("img"); image.src = images[0]; image.alt = name; frameDoc.querySelector(".seo-service-copy")?.after(image); }
    }
  } else {
    const card = frameDoc.querySelector(`.serv-card[data-id="${fallback?.id || ""}"]`) || frameDoc.querySelector(".serv-card");
    if (card) {
      card.dataset.previewTarget = "";
      if (!compareCurrent) {
        setText(".serv-title a", name, card);
        setText(".serv-desc", description, card);
        setText(".serv-price", price ? `$${price}` : "Precio a consultar", card);
        ensureChips(card, "serv-intents", lines("intent"));
        ensureChips(card, "serv-tags", lines("tags"));
        let ideal = card.querySelector(".serv-ideal-for");
        if (!ideal && lines("idealFor").length) {
          ideal = frameDoc.createElement("div"); ideal.className = "serv-detail serv-ideal-for";
          const heading = frameDoc.createElement("h4"); heading.className = "serv-detail-title"; heading.textContent = "Ideal para";
          const list = frameDoc.createElement("ul"); list.className = "serv-detail-list";
          ideal.append(heading, list);
          card.querySelector(".serv-card-footer")?.before(ideal);
        }
        if (ideal) setList("ul", lines("idealFor"), ideal);
        let badge = card.querySelector(".serv-featured-badge");
        if (getControl(formService, "featured")?.checked && !badge) { badge = frameDoc.createElement("span"); badge.className = "serv-featured-badge"; badge.textContent = "Destacado"; card.querySelector(".serv-card-header")?.appendChild(badge); }
        if (badge) badge.hidden = !getControl(formService, "featured")?.checked;
        const mainImage = card.querySelector("img");
        if (mainImage && images[0]) { mainImage.src = images[0]; mainImage.alt = name; mainImage.hidden = false; }
        else if (mainImage) mainImage.hidden = true;
        else if (images[0]) { const image = frameDoc.createElement("img"); image.src = images[0]; image.alt = name; card.querySelector(".serv-card-header")?.after(image); }
      }
    }
  }
  requestAnimationFrame(() => { frame.style.height = `${Math.max(320, frameDoc.documentElement.scrollHeight + 12)}px`; });
}
let editorDirty = false;
formService?.addEventListener("input", () => { editorDirty = true; updateServicePreview(); });
previewMode?.addEventListener("change", () => updateServicePreview(true));
document.getElementById("previewCurrent")?.addEventListener("change", () => updateServicePreview(true));
window.addEventListener("beforeunload", (event) => { if (editorDirty && !serviceModal?.hidden) event.preventDefault(); });
formService?.querySelector('button[value="cancel"]')?.addEventListener("click", () => { if (!editorDirty || confirm("Hay cambios sin guardar. ¿Volver igualmente?")) { editorDirty = false; closeDialogSafe(serviceModal); } });
document.querySelectorAll("[data-editor-view]").forEach((button) => button.addEventListener("click", () => {
  const view = button.dataset.editorView;
  serviceModal.dataset.view = view;
  document.querySelectorAll("[data-editor-view]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
}));
window.addEventListener("popstate", () => {
  const edit = new URLSearchParams(location.search).get("edit");
  if (!edit && serviceModal && !serviceModal.hidden) {
    if (editorDirty && !confirm("Hay cambios sin guardar. ¿Volver igualmente?")) { history.pushState(null, "", new URL(location.href).toString() + `&edit=${formService.dataset.id || "new"}`); return; }
    editorDirty = false;
    closeDialogSafe(serviceModal);
  }
});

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
    notify(cmsErrorMessage(err), true);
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
  whatsappPreviewLink.textContent = "Vista de texto: no se abre WhatsApp desde el editor.";
}

function updateServiceDiagnostics(service = {}) {
  if (!serviceDiagnostics) return;
  const warnings = [];
  if (typeof service.active === "undefined") warnings.push("Este trabajo todavía no está preparado para editar desde aquí.");
  if (!service.slug) warnings.push("La dirección permanente de este trabajo aún no está disponible.");
  if (!service.descriptionShort) warnings.push("Falta la descripción que aparece en el catálogo.");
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
