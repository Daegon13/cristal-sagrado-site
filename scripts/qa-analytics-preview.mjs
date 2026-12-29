import { readFile, writeFile, mkdir } from "node:fs/promises";

const html = await readFile(new URL("../admin/index.html", import.meta.url), "utf8");
const fixture = {
  schemaVersion: 1, period: "days7", timezone: "America/Montevideo", status: "available",
  startAt: "2026-12-01T03:00:00.000Z", endAt: "2026-12-07T15:00:00.000Z", lastSuccessAt: "2026-12-07T15:00:00.000Z",
  totals: { visitors: 128, visits: 176, pageviews: 314, whatsappClicks: 19 },
  comparison: Object.fromEntries(Object.entries({ visitors: [128, 111], visits: [176, 183], pageviews: [314, 291], whatsappClicks: [19, 12] }).map(([key, [current, previous]]) => [key, { current, previous, difference: current - previous, percent: (current - previous) / previous * 100 }])),
  series: [8, 13, 12, 16, 14, 19, 17].map((visits, index) => ({ date: `2026-12-0${index + 1}`, visits, pageviews: visits * 2, events: visits + 4, whatsappClicks: index + 1 })),
  sources: [{ name: "Instagram", count: 90 }, { name: "Google", count: 42 }, { name: "Tráfico directo", count: 28 }, { name: "Otros sitios", count: 12 }],
  pages: [{ name: "/", count: 77 }, { name: "/tarot/", count: 36 }, { name: "/magia-roja/", count: 31 }],
  devices: [{ name: "mobile", count: 120 }, { name: "desktop", count: 43 }, { name: "tablet", count: 13 }],
  campaigns: [{ name: "instagram_taro", count: 31 }],
  events: { wa_open: 31, wa_cancel: 7, wa_validation_error: 4, wa_case_valid: 20, wa_outbound: 19, wa_direct_outbound: 9, wa_guided_outbound: 10, form_submit: 6, service_detail: 24, service_wa: 8 },
  comparableEventRoutes: true,
};
const script = `<script type="module">import { renderAnalytics } from "/admin/analytics-center.js";
document.body.classList.remove("auth-locked"); document.getElementById("authOverlay").hidden = true;
document.getElementById("tab-home").classList.remove("active"); document.getElementById("tab-analytics").classList.add("active");
document.querySelectorAll(".tablink").forEach(el => el.classList.toggle("active", el.dataset.tab === "tab-analytics"));
document.querySelector('.tablink[data-tab="tab-analytics"]').scrollIntoView({ block: "nearest", inline: "nearest" });
document.getElementById("analyticsStatus").textContent = "DATOS SINTÉTICOS PARA REVISIÓN VISUAL · Última actualización: 07/12/2026 12:00";
const snapshot = ${JSON.stringify(fixture)}; renderAnalytics(snapshot);
document.getElementById("analyticsChartMetric").addEventListener("change", () => renderAnalytics(snapshot));
document.getElementById("analyticsPeriod").addEventListener("change", () => { document.getElementById("analyticsStatus").textContent = "DATOS SINTÉTICOS PARA REVISIÓN VISUAL · Solo se muestra el período de 7 días en esta vista de prueba."; });
</script>`;
const page = html.replace('<script type="module" src="./app.js" defer></script>', "")
  .replaceAll('href="styles.css"', 'href="/admin/styles.css"')
  .replaceAll('href="admin-styles-addon.css"', 'href="/admin/admin-styles-addon.css"')
  .replaceAll('href="polish.css"', 'href="/admin/polish.css"')
  .replaceAll('href="analytics-center.css"', 'href="/admin/analytics-center.css"')
  .replace("</body>", `${script}</body>`);
await mkdir(new URL("../.local/", import.meta.url), { recursive: true });
await writeFile(new URL("../.local/admin4-analytics-preview.html", import.meta.url), page, "utf8");
console.log("Vista sintética local: /.local/admin4-analytics-preview.html");
