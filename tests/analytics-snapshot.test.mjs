import assert from "node:assert/strict";
import test from "node:test";
import { buildPeriod } from "../scripts/weekly-analytics-report.mjs";
import { fetchSnapshot, formatPrivateDiagnostics, makeSnapshot, measureApiCalls, snapshotRanges, syncSnapshots, validateSnapshot } from "../scripts/analytics-snapshot.mjs";

const now = new Date("2026-12-07T15:00:00.000Z");
const ranges = snapshotRanges(now);
const stats = (visitors = 9) => buildPeriod({ visitors, visits: 12, pageviews: 18 }, { events: [{ x: "wa_outbound", y: 3 }, { x: "wa_direct_outbound", y: 2 }], referrers: [{ x: "instagram.com", y: 4 }], pages: [{ x: "/tarot/?email=private", y: 6 }] });
const series = { pageviews: [{ x: "2026-12-07", y: 18 }], sessions: [{ x: "2026-12-07", y: 12 }] };

test("dry-run usage meter counts HTTP attempts and response bytes without logging data", async () => {
  const { usage, measuredFetch } = measureApiCalls(async () => new Response('{"visitors":2}', { status: 200 }));
  await measuredFetch("https://umami.example/api/stats");
  assert.deepEqual(usage, { requests: 1, responseBytes: 14, errors: 0, sizesComplete: true });
});

test("private diagnostics format exact ranges and snapshot metrics without extra API calls", () => {
  const snapshot = makeSnapshot("today", ranges.today, stats(12), stats(0), {
    pageviews: [{ x: "2026-12-08T10:00:00.000Z", y: 20 }],
    sessions: [{ x: "2026-12-08T10:00:00.000Z", y: 18 }],
  }, [{ t: "2026-12-08T10:00:00.000Z", x: "wa_outbound", y: 4 }], now);
  const lines = formatPrivateDiagnostics([{ period: "today", snapshot }]);
  assert.match(lines[0], new RegExp(`inicio=${snapshot.startAt}`));
  assert.match(lines[0], new RegExp(`fin=${snapshot.endAt}`));
  assert.match(lines[0], /visitantes=12; sesiones=12; páginas_vistas=18; wa_outbound=3; puntos_serie=1/);
});

test("Montevideo periods compare the same elapsed time, including partial today", () => {
  assert.equal(new Date(ranges.today.current.start).toISOString(), "2026-12-07T03:00:00.000Z");
  assert.equal(new Date(ranges.today.previous.start).toISOString(), "2026-12-06T03:00:00.000Z");
  for (const range of Object.values(ranges)) assert.equal(range.current.end - range.current.start, range.previous.end - range.previous.start);
});

test("snapshot uses interval unique visitors, never sums series; no private URL data", () => {
  const snapshot = makeSnapshot("days7", ranges.days7, stats(), stats(0), series, [{ t: "2026-12-07", x: "wa_outbound", y: 3 }, { t: "2026-12-07", x: "wa_direct_outbound", y: 2 }], now);
  assert.equal(snapshot.totals.visitors, 9);
  assert.equal(snapshot.comparison.visitors.percent, null);
  assert.equal(snapshot.series[0].events, 3);
  assert.equal(snapshot.series[0].whatsappClicks, 3);
  assert.equal(snapshot.pages[0].name, "/tarot/");
  assert.equal(snapshot.sources[0].name, "Instagram");
  assert.equal(snapshot.sourceDenominator.includes("vistas"), true);
  assert.equal(JSON.stringify(snapshot).includes("email=private"), false);
  assert.throws(() => validateSnapshot({ ...snapshot, totals: { visitors: -1 } }), /inválido/);
  assert.throws(() => validateSnapshot({ ...snapshot, comparison: { ...snapshot.comparison, visitors: { ...snapshot.comparison.visitors, difference: 99 } } }), /inválida/);
  assert.throws(() => validateSnapshot({ ...snapshot, series: [{ ...snapshot.series[0], events: -1 }] }), /inválido/);
});

test("401 stops before fan-out and a failed sync retains the last valid document", async () => {
  let calls = 0;
  const denied = async () => { calls++; return { ok: false, status: 401 }; };
  await assert.rejects(fetchSnapshot("today", ranges.today, { base: "https://umami.example/api", websiteId: "site", apiKey: "fake", now, fetchImpl: denied }), /401/);
  assert.equal(calls, 1);
  const writes = [];
  await assert.rejects(syncSnapshots({ writer: { writeSnapshot: (id, value) => writes.push({ id, value }) }, base: "https://umami.example/api", websiteId: "site", apiKey: "fake", now, dryRun: false, fetchImpl: denied }), /401/);
  assert.equal(writes.length, 0);
});

test("valid API mock reads totals for both intervals and writes stable document IDs", async () => {
  const writes = [];
  const seen = [];
  const fetchImpl = async (input) => {
    const url = new URL(input);
    seen.push(url);
    if (url.pathname.endsWith("/stats")) return { ok: true, json: async () => ({ visitors: 7, visits: 8, pageviews: 10 }) };
    if (url.pathname.endsWith("/pageviews")) return { ok: true, json: async () => ({ pageviews: [], sessions: [] }) };
    if (url.pathname.endsWith("/events/series")) return { ok: true, json: async () => [] };
    if (url.pathname.endsWith("/metrics") && url.searchParams.get("type") === "event") {
      const count = url.searchParams.get("startAt") === String(ranges.days7.previous.start) ? 2 : 5;
      return { ok: true, json: async () => [{ x: "wa_outbound", y: count }] };
    }
    return { ok: true, json: async () => [] };
  };
  const writer = { writeSnapshot: (id, snapshot) => writes.push({ id, snapshot }) };
  await syncSnapshots({ writer, base: "https://umami.example/api", websiteId: "site", apiKey: "fake", now, dryRun: false, fetchImpl });
  assert.deepEqual(writes.map(({ id }) => id), ["today", "days7", "days30"]);
  assert.equal(writes[2].snapshot.totals.visitors, 7);
  assert.equal(writes[1].snapshot.comparison.whatsappClicks.current, 5);
  assert.equal(writes[1].snapshot.comparison.whatsappClicks.previous, 2);
  assert.equal(seen.filter((url) => url.pathname.endsWith("/stats")).length, 6);
  assert.equal(seen.length, 33);
  for (const range of Object.values(ranges)) {
    const previous = seen.filter((url) => url.searchParams.get("startAt") === String(range.previous.start));
    assert.deepEqual(previous.map((url) => url.pathname.split("/").at(-1)).sort(), ["metrics", "stats"]);
    assert.equal(previous.find((url) => url.pathname.endsWith("/metrics")).searchParams.get("type"), "event");
  }
});
