import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

const base = process.env.QA_CHROME || "http://127.0.0.1:9236";
const targets = await (await fetch(`${base}/json/list`)).json();
const target = targets.find((item) => item.type === "page");
assert.ok(target, "No hay pestaña Chrome de QA.");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
let nextId = 0;
const pending = new Map();
socket.addEventListener("message", ({ data }) => {
  const response = JSON.parse(data);
  const task = pending.get(response.id);
  if (!task) return;
  pending.delete(response.id);
  response.error ? task.reject(Error(response.error.message)) : task.resolve(response.result);
});
const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++nextId; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const result = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
  return result.result.value;
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
try {
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Page.navigate", { url: "http://127.0.0.1:4324/.local/admin4-analytics-preview.html" });
  for (let i = 0; i < 30; i++) { if (await evaluate("document.querySelectorAll('#analyticsMetrics .analytics-metric').length === 4")) break; await wait(200); }
  assert.equal(await evaluate("document.querySelectorAll('#analyticsMetrics .analytics-metric').length"), 4, "No se renderizaron las cuatro métricas sintéticas.");
  const observations = [];
  for (const width of [320, 390, 768, 1024, 1440]) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 390 });
    await wait(200);
    await evaluate("document.querySelector('.tablink[data-tab=tab-analytics]').scrollIntoView({block:'nearest',inline:'nearest'})");
    const state = await evaluate("({ innerWidth, scrollWidth:document.documentElement.scrollWidth, content:Math.round(document.querySelector('#tab-analytics').getBoundingClientRect().width), cards:document.querySelectorAll('#analyticsMetrics .analytics-metric').length, status:document.getElementById('analyticsStatus').textContent })");
    assert.ok(state.status.includes("DATOS SINTÉTICOS"));
    assert.ok(state.scrollWidth <= state.innerWidth + 2, `Desborde horizontal a ${width}px: ${JSON.stringify(state)}`);
    observations.push({ width, ...state });
    if (width === 390 || width === 1440) {
      const screenshot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
      await writeFile(new URL(`../docs/visual-qa/admin4-analytics-${width}.png`, import.meta.url), Buffer.from(screenshot.data, "base64"));
    }
  }
  await evaluate("document.getElementById('analyticsChartMetric').value='whatsappClicks'; document.getElementById('analyticsChartMetric').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelectorAll('#analyticsChart .analytics-bar').length"), 7);
  console.log(JSON.stringify({ result: "PASS_SYNTHETIC_CHROME", observations }));
} finally {
  socket.close();
}
