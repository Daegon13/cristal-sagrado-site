import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const credentials = JSON.parse(await readFile(resolve(".local", "catalog-migration", "dev-admin.json"), "utf8"));
if (credentials.projectId !== "demo-cristal-catalog") throw new Error("Credenciales fuera del proyecto demo");
const origin = process.env.QA_ORIGIN || "http://127.0.0.1:4321";
const debuggerUrl = process.env.QA_CHROME || "http://127.0.0.1:9235";
const targets = await (await fetch(`${debuggerUrl}/json/list`)).json();
const target = targets.find((item) => item.type === "page");
assert.ok(target, "Chrome QA sin pestaña");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
let nextId = 0;
const pending = new Map();
const exceptions = [];
const firestoreRequests = [];
ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text);
  if (message.method === "Network.requestWillBeSent" && /(?:firestore\.googleapis\.com|:(?:8080|18080)\/)/.test(message.params.request.url)) firestoreRequests.push(message.params.request.url);
  const job = pending.get(message.id);
  if (!job) return;
  pending.delete(message.id);
  message.error ? job.reject(Error(message.error.message)) : job.resolve(message.result);
});
const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++nextId; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (expression, label) => {
  for (let attempt = 0; attempt < 40; attempt++) {
    const value = await evaluate(expression);
    if (value) return value;
    await pause(250);
  }
  throw new Error(`Timeout: ${label}; auth=${await evaluate("document.getElementById('authMsg')?.textContent || ''")}; exceptions=${exceptions.join(" | ")}`);
};
const screenshot = async (filename) => {
  const image = await call("Page.captureScreenshot", { format: "jpeg", quality: 80, captureBeyondViewport: false });
  await writeFile(resolve("docs", "visual-qa", filename), Buffer.from(image.data, "base64"));
};
try {
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Network.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: `${origin}/admin/?emulator=${process.env.QA_EMULATOR || "1"}` });
  await waitFor("!!document.getElementById('formLogin')", "formulario login");
  await waitFor("document.documentElement.dataset.adminReady === 'true'", "módulo Admin cargado");
  await evaluate(`(() => { const f=document.getElementById('formLogin'); f.elements.namedItem('email').value=${JSON.stringify(credentials.email)}; f.elements.namedItem('password').value=${JSON.stringify(credentials.password)}; f.requestSubmit(); return true; })()`);
  const count = await waitFor("document.querySelectorAll('#servicesList .service-item').length", "lista de trabajos");
  assert.equal(count, 19, "18 trabajos originales y uno creado en la prueba de publicación");
  await waitFor("document.querySelectorAll('#dashboardSummary .dashboard-stat').length === 7", "resumen real del panel");
  await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await screenshot("admin2-after-home-mobile.jpg");
  await call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.querySelector('a.tablink[href*=\"cat=roja\"]').click()\ntrue");
  await waitFor("document.getElementById('tab-servicios').classList.contains('active')", "pestaña servicios");
  await pause(500);
  const readsBeforeSearch = firestoreRequests.length;
  assert.equal(await evaluate("(() => { const input=document.getElementById('serviceSearch'); input.value='lazo carmesi'; input.dispatchEvent(new Event('input')); return document.querySelectorAll('#servicesList .service-item').length; })()"), 1, "Búsqueda sin acentos");
  assert.equal(firestoreRequests.length, readsBeforeSearch, "Buscar no consulta Firestore");
  await evaluate("(() => { const input=document.getElementById('serviceSearch'); input.value=''; input.dispatchEvent(new Event('input')); return true; })()");
  assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth + 2"), false);
  await screenshot("admin2-after-desktop.jpg");

  for (const width of [320, 360, 390, 414, 768, 1024, 1440]) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 414 });
    await pause(100);
    assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth + 2"), false, `Lista sin scroll horizontal a ${width}px`);
    if (width === 320) await screenshot("admin2-after-list-320.jpg");
  }

  await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await pause(350);
  await screenshot("admin2-after-mobile-list.jpg");
  await evaluate("document.querySelector('#servicesList .service-item [data-act=edit]').click()\ntrue");
  await waitFor("document.getElementById('serviceModal').open", "editor móvil");
  for (const width of [320, 360, 390, 414, 768, 1024, 1440]) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 414 });
    await pause(100);
    assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth + 2"), false, `Editor sin scroll de página a ${width}px`);
    assert.equal(await evaluate("document.getElementById('formService').scrollWidth > document.getElementById('formService').clientWidth + 2"), false, `Editor sin desborde a ${width}px`);
    if (width === 320) await screenshot("admin2-after-editor-320.jpg");
  }
  await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await screenshot("admin2-after-mobile-editor.jpg");
  await evaluate("(() => { const form=document.getElementById('formService'); form.scrollTop=form.scrollHeight; return true; })()");
  await pause(150);
  await screenshot("admin2-after-mobile-actions.jpg");

  const before = firestoreRequests.length;
  await call("Page.navigate", { url: `${origin}/magia-roja/` });
  await waitFor("document.querySelectorAll('.serv-card[data-id]').length === 18", "categoría estática");
  await pause(600);
  assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth + 2"), false);
  assert.equal(await evaluate("document.querySelector('[data-cms-static]')?.getAttribute('data-cms-static')"), "true");
  assert.equal(firestoreRequests.length - before, 0, "La categoría CMS no consulta Firestore en el navegador");
  await screenshot("admin2-after-category-mobile.jpg");
  assert.deepEqual(exceptions, [], "Sin excepciones JavaScript");
  console.log(`Chrome QA: admin 19 trabajos tras publicación de prueba, login emulado, editor móvil, categoría HTML sin lecturas cliente; ${firestoreRequests.length} lecturas admin`);
} finally { ws.close(); }
