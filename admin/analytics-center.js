import { doc, getDocFromServer } from "firebase/firestore";

const $ = (id) => document.getElementById(id);
const number = (value) => Number.isFinite(value) ? new Intl.NumberFormat("es-UY").format(value) : "No disponible";
const dateText = (value) => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("es-UY", { dateStyle: "short", timeStyle: "short", timeZone: "America/Montevideo" }).format(date) : "No disponible";
};

export function snapshotState(snapshot, now = Date.now(), maxAgeMinutes = 120) {
  if (!snapshot) return "unconfigured";
  if (snapshot.status === "error") return "error";
  if (snapshot.schemaVersion !== 1 || snapshot.status !== "available") return "invalid";
  const age = now - Date.parse(snapshot.lastSuccessAt);
  if (!Number.isFinite(age) || age < 0) return "invalid";
  return age > maxAgeMinutes * 60_000 ? "stale" : "available";
}

function empty(node, message = "Sin datos registrados para este período.") {
  node.replaceChildren();
  const p = document.createElement("p");
  p.className = "muted";
  p.textContent = message;
  node.append(p);
}

function list(id, rows, label, denominator = null) {
  const node = $(id);
  if (!rows?.length) return empty(node);
  const ol = document.createElement("ol");
  ol.className = "analytics-list";
  for (const row of rows.slice(0, 10)) {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = label(row);
    const strong = document.createElement("strong");
    const ratio = denominator > 0 ? ` · ${((row.count / denominator) * 100).toFixed(1)}%` : "";
    strong.textContent = `${number(row.count)}${ratio}`;
    li.append(span, strong);
    ol.append(li);
  }
  node.replaceChildren(ol);
}

function pageLabel(row) {
  const path = row.name || "/";
  if (path === "/") return "Inicio · /";
  const last = path.split("/").filter(Boolean).at(-1) || path;
  const title = last.replaceAll("-", " ").replace(/^./, (letter) => letter.toUpperCase());
  return `${title} · ${path}`;
}

function deviceLabel(row) {
  const labels = { mobile: "Celular", desktop: "Computadora", tablet: "Tablet" };
  return labels[row.name?.toLowerCase()] || "Otros";
}

const METRICS = [
  ["visitors", "Visitantes"], ["visits", "Visitas"], ["pageviews", "Páginas vistas"], ["whatsappClicks", "Clics hacia WhatsApp"],
];
const EVENTS = [
  ["wa_open", "Abrieron el formulario"], ["wa_cancel", "Cancelaron"], ["wa_validation_error", "Errores de validación"],
  ["wa_case_valid", "Consultas válidas"], ["wa_outbound", "Intentaron abrir WhatsApp"],
  ["wa_direct_outbound", "Acceso directo"], ["wa_guided_outbound", "Acceso guiado"],
  ["form_submit", "Enviaron formulario"], ["service_detail", "Abrieron ficha de trabajo"], ["service_wa", "WhatsApp desde trabajo"],
];

function renderMetrics(snapshot) {
  const node = $("analyticsMetrics");
  node.replaceChildren();
  for (const [key, label] of METRICS) {
    const card = document.createElement("article");
    card.className = "card analytics-metric";
    const title = document.createElement("h3");
    title.textContent = label;
    const value = document.createElement("strong");
    value.textContent = number(snapshot.totals?.[key]);
    const delta = document.createElement("p");
    const comparison = snapshot.comparison?.[key];
    delta.className = "muted";
    delta.textContent = comparison && Number.isFinite(comparison.previous)
      ? `${comparison.difference > 0 ? "+" : ""}${number(comparison.difference)} respecto al período anterior${comparison.percent === null ? " · porcentaje no disponible" : ` · ${comparison.percent > 0 ? "+" : ""}${comparison.percent.toFixed(1)}%`}`
      : "Comparación no disponible";
    card.append(title, value, delta);
    node.append(card);
  }
}

function renderChart(snapshot) {
  const metric = $("analyticsChartMetric").value;
  const rows = snapshot.series?.filter((row) => Number.isFinite(row[metric])) || [];
  const chart = $("analyticsChart");
  const text = $("analyticsChartText");
  if (!rows.length) { empty(chart); text.replaceChildren(); return; }
  const max = Math.max(1, ...rows.map((row) => row[metric]));
  const bars = document.createElement("div");
  bars.className = "analytics-bars";
  bars.style.setProperty("--bar-count", String(rows.length));
  const table = document.createElement("table");
  table.className = "analytics-sr-table";
  const caption = document.createElement("caption");
  caption.textContent = `Evolución de ${({ visits: "visitas", pageviews: "páginas vistas", events: "eventos", whatsappClicks: "clics hacia WhatsApp" })[metric]}`;
  table.append(caption);
  for (const row of rows) {
    const label = row.date.slice(0, 16).replace("T", " ");
    const bar = document.createElement("div");
    bar.className = "analytics-bar";
    bar.style.height = `${Math.max(2, row[metric] / max * 100)}%`;
    bar.tabIndex = 0;
    bar.setAttribute("aria-label", `${label}: ${number(row[metric])}`);
    bar.title = `${label}: ${number(row[metric])}`;
    const showValue = () => { $("analyticsSelectedPoint").textContent = bar.title; };
    bar.addEventListener("focus", showValue);
    bar.addEventListener("click", showValue);
    bars.append(bar);
    const tr = document.createElement("tr");
    for (const value of [label, number(row[metric])]) { const td = document.createElement("td"); td.textContent = value; tr.append(td); }
    table.append(tr);
  }
  chart.replaceChildren(bars);
  chart.setAttribute("aria-label", `Máximo ${number(max)}; ${rows.length} puntos. Tabla de datos disponible a continuación.`);
  text.replaceChildren(table);
}

export function renderAnalytics(snapshot) {
  renderMetrics(snapshot);
  renderChart(snapshot);
  const sourceTotal = snapshot.sources?.reduce((sum, row) => sum + row.count, 0) || 0;
  list("analyticsSources", snapshot.sources, (row) => row.name, sourceTotal);
  list("analyticsPages", snapshot.pages, pageLabel);
  list("analyticsDevices", snapshot.devices, deviceLabel);
  const campaignClicks = new Map(snapshot.campaignLeads?.map((row) => [row.name, row.count]) || []);
  list("analyticsCampaigns", snapshot.campaigns, (row) => `${row.name} · Origen no disponible · Clics hacia WhatsApp con esta campaña: ${campaignClicks.has(row.name) ? number(campaignClicks.get(row.name)) : "No disponible"}`);
  const eventRows = EVENTS.map(([key, name]) => ({ name, count: snapshot.events?.[key] })).filter((row) => Number.isFinite(row.count));
  list("analyticsEvents", eventRows, (row) => row.name);
  const note = document.createElement("p");
  note.className = "muted";
  note.textContent = snapshot.comparableEventRoutes ? "Rutas de WhatsApp comparables entre períodos." : "Las rutas directas y guiadas cambiaron entre períodos; su comparación no es fiable.";
  $("analyticsEvents").append(note);
  $("analyticsContent").hidden = false;
}

export function setupAnalytics(db, isAuthorized) {
  let activeRequest = 0;
  let current;
  const status = $("analyticsStatus");
  const home = $("analyticsHomeSummary");
  async function load(period = $("analyticsPeriod").value, homeOnly = false) {
    if (!isAuthorized()) return;
    const request = ++activeRequest;
    if (!homeOnly) status.textContent = "Consultando última revisión guardada…";
    try {
      const [result, syncResult] = homeOnly
        ? [await getDocFromServer(doc(db, "analyticsSnapshots", period)), null]
        : await Promise.all([getDocFromServer(doc(db, "analyticsSnapshots", period)), getDocFromServer(doc(db, "analyticsSnapshots", "_status"))]);
      if (request !== activeRequest || !isAuthorized()) return;
      const snapshot = result.exists() ? result.data() : null;
      const sync = syncResult?.exists() ? syncResult.data() : null;
      const state = snapshotState(snapshot, Date.now(), Math.max(120, (sync?.intervalMinutes || 60) * 2));
      const syncState = sync?.state === "updating" && Date.now() - Date.parse(sync.lastAttemptAt) > 15 * 60_000 ? "error" : sync?.state;
      if (homeOnly) {
        home.textContent = state === "unconfigured" ? "Estadísticas todavía no configuradas." : state === "invalid" ? "Datos no disponibles." :
          `Últimos 7 días: ${number(snapshot.totals?.visitors)} visitantes · ${number(snapshot.totals?.pageviews)} páginas vistas · ${number(snapshot.totals?.whatsappClicks)} clics hacia WhatsApp. Actualizado: ${dateText(snapshot.lastSuccessAt)}${state === "stale" ? " (datos antiguos)" : ""}.`;
        return;
      }
      if (state === "unconfigured") { status.textContent = syncState === "error" ? "Error de sincronización; todavía no hay datos válidos." : syncState === "updating" ? "Datos actualizándose; todavía no hay una revisión disponible." : "Estadísticas todavía no configuradas."; $("analyticsContent").hidden = true; return; }
      if (state === "invalid") { status.textContent = "La revisión guardada no tiene un formato válido."; $("analyticsContent").hidden = true; return; }
      current = snapshot;
      renderAnalytics(snapshot);
      const label = syncState === "error" ? "Error de sincronización; última revisión válida" : syncState === "updating" ? "Datos actualizándose; se muestra la última revisión válida" : state === "stale" ? "Datos antiguos" : snapshot.totals.visitors === 0 && snapshot.totals.pageviews === 0 ? "Sin datos registrados" : "Datos disponibles";
      status.textContent = `${label} · Última actualización exitosa: ${dateText(snapshot.lastSuccessAt)} · ${new Date(snapshot.startAt).toLocaleDateString("es-UY", { timeZone: "America/Montevideo" })} a ${dateText(snapshot.endAt)}. La comparación usa igual tiempo transcurrido del período anterior.`;
    } catch (error) {
      if (request !== activeRequest) return;
      if (homeOnly) home.textContent = "No se pudo consultar el resumen.";
      else status.textContent = error?.code === "permission-denied" ? "No tenés permiso para consultar estas estadísticas." : "No se pudo consultar la última revisión. Intentá de nuevo.";
    }
  }
  $("analyticsPeriod")?.addEventListener("change", () => load());
  $("analyticsRefresh")?.addEventListener("click", () => load());
  $("analyticsChartMetric")?.addEventListener("change", () => { if (current) renderChart(current); });
  return { load, clear() { ++activeRequest; current = null; $("analyticsContent").hidden = true; home.textContent = "Consultando resumen…"; } };
}
