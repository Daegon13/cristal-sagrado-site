import { pathToFileURL } from "node:url";
import { apiGet, buildPeriod, localDateParts, normalizeApiBase, percentChange, utcForLocalMidnight } from "./weekly-analytics-report.mjs";

const TIMEZONE = "America/Montevideo";
export const PERIODS = Object.freeze({ today: 1, days7: 7, days30: 30 });

function midnightForOffset(now, offset) {
  const p = localDateParts(now);
  const date = new Date(Date.UTC(p.year, p.month - 1, p.day - offset));
  return utcForLocalMidnight(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function snapshotRanges(now = new Date()) {
  const end = now.getTime();
  if (!Number.isFinite(end)) throw new Error("Fecha inválida.");
  return Object.fromEntries(Object.entries(PERIODS).map(([id, days]) => {
    const start = midnightForOffset(now, days - 1);
    const previousStart = midnightForOffset(now, days * 2 - 1);
    return [id, { current: { start, end }, previous: { start: previousStart, end: previousStart + (end - start) } }];
  }));
}

const validCount = (value) => Number.isSafeInteger(value) && value >= 0;
const cleanRows = (rows, limit = 30) => rows.slice(0, limit).map(({ name, count }) => ({ name, count }));
const comparison = (current, previous) => ({ current, previous, difference: current - previous, percent: percentChange(current, previous) });

function classifySource(name) {
  if (name === "(direct)" || name === "direct") return "Tráfico directo";
  let host;
  try { host = new URL(/^https?:\/\//i.test(name) ? name : `https://${name}`).hostname.toLowerCase(); }
  catch { return "Origen desconocido"; }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) return "Instagram";
  if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com") return "Facebook";
  if (host === "google.com" || host.startsWith("google.") || host.endsWith(".google.com")) return "Google";
  return "Otros sitios";
}

export function makeSnapshot(id, range, current, previous, series, eventSeries = [], now = new Date()) {
  if (!PERIODS[id]) throw new Error("Período desconocido.");
  for (const value of [current.visitors, current.visits, current.pageviews, previous.visitors, previous.visits, previous.pageviews]) {
    if (!validCount(value)) throw new Error("Totales de Umami inválidos.");
  }
  if (!series || !Array.isArray(series.pageviews) || !Array.isArray(series.sessions)) throw new Error("Serie de Umami inválida.");
  if (!Array.isArray(eventSeries)) throw new Error("Serie de eventos inválida.");
  const points = new Map();
  for (const [key, rows] of [["pageviews", series.pageviews], ["visits", series.sessions]]) {
    for (const row of rows) {
      if (typeof row.x !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(row.x) || !validCount(row.y)) throw new Error("Punto temporal inválido.");
      const date = id === "today" ? row.x : row.x.slice(0, 10);
      const point = points.get(date) || { date, pageviews: null, visits: null, visitors: null, events: 0, whatsappClicks: 0 };
      point[key] = row.y;
      points.set(date, point);
    }
  }
  for (const row of eventSeries) {
    if (typeof row.t !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(row.t) || typeof row.x !== "string" || !validCount(row.y)) throw new Error("Evento temporal inválido.");
    if (!["wa_direct_outbound", "wa_guided_outbound"].includes(row.x)) {
      const date = id === "today" ? row.t : row.t.slice(0, 10);
      const point = points.get(date) || { date, pageviews: null, visits: null, visitors: null, events: 0, whatsappClicks: 0 };
      point.events = (point.events || 0) + row.y;
      if (row.x === "wa_outbound") point.whatsappClicks = (point.whatsappClicks || 0) + row.y;
      points.set(date, point);
    }
  }
  const events = Object.fromEntries(Object.entries(current.eventCounts).filter(([key]) => ["wa_open", "wa_cancel", "wa_validation_error", "wa_case_valid", "wa_outbound", "wa_direct_outbound", "wa_guided_outbound", "form_submit", "service_detail", "service_wa"].includes(key)));
  const sources = new Map();
  for (const row of current.referrers) sources.set(classifySource(row.name), (sources.get(classifySource(row.name)) || 0) + row.count);
  const wa = current.eventCounts.wa_outbound;
  const previousWa = previous.eventCounts.wa_outbound;
  const snapshot = {
    schemaVersion: 1, period: id, timezone: TIMEZONE,
    startAt: new Date(range.current.start).toISOString(), endAt: new Date(range.current.end).toISOString(),
    previousStartAt: new Date(range.previous.start).toISOString(), previousEndAt: new Date(range.previous.end).toISOString(),
    generatedAt: now.toISOString(), lastSuccessAt: now.toISOString(), status: "available",
    totals: { visitors: current.visitors, visits: current.visits, pageviews: current.pageviews, whatsappClicks: wa },
    comparison: { visitors: comparison(current.visitors, previous.visitors), visits: comparison(current.visits, previous.visits), pageviews: comparison(current.pageviews, previous.pageviews), whatsappClicks: comparison(wa, previousWa) },
    events, segmentedEvents: current.segmented, comparableEventRoutes: current.segmented === previous.segmented,
    series: [...points.values()].sort((a, b) => a.date.localeCompare(b.date)),
    sources: [...sources].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    sourceDenominator: "vistas con referrer clasificado; no visitantes únicos",
    pages: cleanRows(current.pages), devices: cleanRows(current.devices), campaigns: cleanRows(current.campaigns), campaignLeads: cleanRows(current.campaignLeads),
    unavailable: ["visitantes por día", "mensajes recibidos", "ventas", "atribución de clics a campañas sin UTM"],
  };
  validateSnapshot(snapshot);
  return snapshot;
}

export function validateSnapshot(value) {
  if (!value || value.schemaVersion !== 1 || !PERIODS[value.period] || value.timezone !== TIMEZONE || value.status !== "available") throw new Error("Esquema de snapshot inválido.");
  for (const count of Object.values(value.totals || {})) if (!validCount(count)) throw new Error("Total inválido.");
  if (Object.keys(value.totals || {}).length !== 4 || !Array.isArray(value.series) || value.series.length > 100 || JSON.stringify(value).length > 200_000) throw new Error("Snapshot incompleto o demasiado grande.");
  for (const key of ["events", "comparison"]) if (!value[key] || typeof value[key] !== "object") throw new Error("Snapshot incompleto.");
  for (const count of Object.values(value.events)) if (!validCount(count)) throw new Error("Evento inválido.");
  for (const key of ["visitors", "visits", "pageviews", "whatsappClicks"]) {
    const item = value.comparison[key];
    if (!item || !validCount(item.current) || !validCount(item.previous)
      || item.difference !== item.current - item.previous
      || (item.percent !== null && !Number.isFinite(item.percent))) throw new Error("Comparación inválida.");
  }
  for (const point of value.series) {
    if (typeof point.date !== "string" || point.date.length > 32) throw new Error("Punto temporal inválido.");
    for (const key of ["pageviews", "visits", "visitors"]) {
      if (point[key] !== null && !validCount(point[key])) throw new Error("Punto temporal inválido.");
    }
    if (!validCount(point.events) || !validCount(point.whatsappClicks)) throw new Error("Punto temporal inválido.");
  }
  for (const key of ["sources", "pages", "devices", "campaigns", "campaignLeads"]) {
    if (!Array.isArray(value[key]) || value[key].length > 100) throw new Error("Lista inválida.");
    for (const item of value[key]) if (typeof item.name !== "string" || item.name.length > 120 || !validCount(item.count)) throw new Error("Fila inválida.");
  }
  return value;
}

export async function fetchSnapshot(id, range, { base, websiteId, apiKey, now = new Date(), fetchImpl = fetch }) {
  if (!base || !websiteId || !apiKey) throw new Error("Falta configuración de Umami.");
  const root = normalizeApiBase(base);
  const website = `websites/${encodeURIComponent(websiteId)}`;
  const get = (suffix, r, extra = {}) => apiGet(root, `${website}/${suffix}`, { startAt: r.start, endAt: r.end, timezone: TIMEZONE, ...extra }, apiKey, fetchImpl);
  // Authenticate before fan-out, so an invalid key does not multiply failed requests.
  const currentStats = await get("stats", range.current);
  const previousStats = await get("stats", range.previous);
  for (const stats of [currentStats, previousStats]) {
    if (!stats || ![stats.visitors, stats.visits, stats.pageviews].every(validCount)) throw new Error("Umami devolvió totales incompletos.");
  }
  const fetchMetrics = async (r) => {
    const [events, referrers, pages, devices, campaigns, campaignLeads] = await Promise.all([
      get("metrics", r, { type: "event", limit: 100 }), get("metrics", r, { type: "referrer", limit: 100 }),
      get("metrics", r, { type: "path", limit: 100 }), get("metrics", r, { type: "device", limit: 100 }),
      get("utm/metrics", r, { type: "utm_campaign" }), get("utm/metrics", r, { type: "utm_campaign", event: "wa_outbound", eventType: 2 }),
    ]);
    if (![events, referrers, pages, devices, campaigns, campaignLeads].every(Array.isArray)) throw new Error("Umami devolvió métricas incompletas.");
    return { events, referrers, pages, devices, campaigns, campaignLeads };
  };
  const [currentMetrics, previousEvents, series, eventSeries] = await Promise.all([
    fetchMetrics(range.current), get("metrics", range.previous, { type: "event", limit: 100 }), get("pageviews", range.current, { unit: id === "today" ? "hour" : "day" }),
    get("events/series", range.current, { unit: id === "today" ? "hour" : "day", limit: 1000 }),
  ]);
  if (!Array.isArray(previousEvents)) throw new Error("Umami devolvió eventos anteriores incompletos.");
  if (!Array.isArray(eventSeries) || eventSeries.length >= 1000) throw new Error("Serie de eventos incompleta o excesiva.");
  return makeSnapshot(id, range, buildPeriod(currentStats, currentMetrics), buildPeriod(previousStats, { events: previousEvents }), series, eventSeries, now);
}

export async function syncSnapshots({ writer, base, websiteId, apiKey, now = new Date(), dryRun = true, fetchImpl = fetch, includeSnapshots = false }) {
  const results = [];
  for (const [id, range] of Object.entries(snapshotRanges(now))) {
    const snapshot = await fetchSnapshot(id, range, { base, websiteId, apiKey, now, fetchImpl });
    if (!dryRun) {
      if (!writer) throw new Error("Firestore no está configurado.");
      await writer.writeSnapshot(id, snapshot);
    }
    results.push({ period: id, generatedAt: snapshot.generatedAt, visitors: snapshot.totals.visitors, ...(includeSnapshots ? { snapshot } : {}) });
  }
  return results;
}

export function measureApiCalls(fetchImpl = fetch) {
  const usage = { requests: 0, responseBytes: 0, errors: 0, sizesComplete: true };
  const measuredFetch = async (...args) => {
    usage.requests++;
    let response;
    try { response = await fetchImpl(...args); }
    catch (error) { usage.errors++; throw error; }
    if (!response.ok) usage.errors++;
    if (typeof response.clone === "function") {
      try { usage.responseBytes += (await response.clone().arrayBuffer()).byteLength; }
      catch { usage.sizesComplete = false; }
    } else {
      usage.sizesComplete = false;
    }
    return response;
  };
  return { usage, measuredFetch };
}

export function formatPrivateDiagnostics(results) {
  return results.map(({ period, snapshot }) => {
    const totals = snapshot.totals;
    const waOutbound = snapshot.events.wa_outbound ?? 0;
    return `${period}: inicio=${snapshot.startAt}; fin=${snapshot.endAt}; visitantes=${totals.visitors}; sesiones=${totals.visits}; páginas_vistas=${totals.pageviews}; wa_outbound=${waOutbound}; puntos_serie=${snapshot.series.length}`;
  });
}

async function main() {
  const dryRun = process.env.DRY_RUN !== "false";
  const { usage, measuredFetch } = measureApiCalls();
  const startedAt = Date.now();
  let writer;
  if (!dryRun) {
    const { connectAnalyticsWriter } = await import("./analytics-firestore-writer.mjs");
    writer = await connectAnalyticsWriter();
  }
  try {
    const interval = Number(process.env.ANALYTICS_MIN_INTERVAL_MINUTES || 360);
    if (!Number.isInteger(interval) || interval < 60 || interval > 1440) throw new Error("Intervalo de sincronización inválido.");
    if (writer && process.env.GITHUB_EVENT_NAME === "schedule") {
      const previous = await writer.readStatus();
      if (Date.now() - Date.parse(previous?.lastSuccessAt || "") < interval * 60_000) {
        console.log("La última sincronización sigue vigente; se omite esta ejecución.");
        return;
      }
    }
    if (writer) await writer.writeStatus({ state: "updating", intervalMinutes: interval, lastAttemptAt: new Date().toISOString() });
    let results;
    try {
      results = await syncSnapshots({ writer, base: process.env.UMAMI_API_BASE, websiteId: process.env.PUBLIC_UMAMI_WEBSITE_ID, apiKey: process.env.UMAMI_API_KEY, now: new Date(), dryRun, fetchImpl: measuredFetch, includeSnapshots: process.argv.includes("--private-diagnostics") });
      if (writer) await writer.writeStatus({ state: "available", lastAttemptAt: new Date().toISOString(), lastSuccessAt: new Date().toISOString() });
    } catch (error) {
      if (writer) await writer.writeStatus({ state: "error", lastAttemptAt: new Date().toISOString() });
      throw error;
    }
    if (process.argv.includes("--private-diagnostics")) {
      if (!dryRun) throw new Error("El diagnóstico detallado solo está permitido en modo seco.");
      for (const line of formatPrivateDiagnostics(results)) console.log(line);
    } else {
      for (const result of results) console.log(`${result.period}: snapshot ${dryRun ? "validado" : "guardado"}; última consulta ${result.generatedAt}`);
    }
  } finally {
    console.log(`Umami: ${usage.requests} solicitudes, ${usage.errors} errores HTTP/red, ${usage.sizesComplete ? usage.responseBytes + " bytes de respuesta" : "tamaño de respuesta parcial"}, ${Date.now() - startedAt} ms de ejecución.`);
    if (writer) await writer.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error instanceof Error ? error.message : "Error de sincronización."); process.exitCode = 1; });
}
