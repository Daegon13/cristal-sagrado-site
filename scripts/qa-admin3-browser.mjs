import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const credentials = JSON.parse(await readFile(resolve(".local/catalog-migration/dev-admin.json"), "utf8"));
if (credentials.projectId !== "demo-cristal-catalog") throw new Error("QA solo admite cuenta demo");
const origin = process.env.QA_ORIGIN || "http://127.0.0.1:4322";
const emulatorMode = process.env.QA_EMULATOR || "1";
if (!["1", "2"].includes(emulatorMode)) throw new Error("QA_EMULATOR inválido");
const visualOnly = process.argv.includes("--visual-only");
const targets = await (await fetch(process.env.QA_CHROME || "http://127.0.0.1:9235/json/list")).json();
const target = targets.find((item) => item.type === "page");
assert.ok(target, "Chrome QA sin pestaña");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
const pending = new Map();
const errors = [];
let nextId = 0;
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  if (message.method === "Page.javascriptDialogOpening") call("Page.handleJavaScriptDialog", { accept: true }).catch((error) => errors.push(error.message));
  const job = pending.get(message.id);
  if (!job) return;
  pending.delete(message.id);
  message.error ? job.reject(Error(message.error.message)) : job.resolve(message.result);
});
const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++nextId; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
const evalJs = async (expression) => {
  const result = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (expression, label) => {
  for (let count = 0; count < 60; count++) { const value = await evalJs(expression); if (value) return value; await pause(250); }
  const state = await evalJs("({url:location.href,authHidden:document.getElementById('authOverlay')?.hidden,authMsg:document.getElementById('authMsg')?.textContent,count:document.querySelectorAll('#servicesList .service-item').length,toast:document.getElementById('adminToast')?.textContent,toastHidden:document.getElementById('adminToast')?.hidden,formValid:document.getElementById('formService')?.checkValidity(),submitDisabled:document.querySelector('#formService [type=submit]')?.disabled,editorHidden:document.getElementById('serviceModal')?.hidden,invalid:[...document.querySelectorAll('#formService :invalid')].map(x=>x.name)})");
  throw new Error(`Timeout ${label}; state=${JSON.stringify(state)}; errors=${errors.join(" | ")}`);
};
const screenshot = async (name) => {
  const result = await call("Page.captureScreenshot", { format: "jpeg", quality: 82, captureBeyondViewport: false });
  await writeFile(resolve("docs/visual-qa", name), Buffer.from(result.data, "base64"));
};
try {
  await call("Page.enable"); await call("Runtime.enable");
  await call("Page.navigate", { url: "about:blank" });
  await waitFor("location.href === 'about:blank'", "página vacía antes de limpiar la sesión demo");
  await call("Storage.clearDataForOrigin", { origin, storageTypes: "all" });
  await call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const visit = String(Date.now());
  await call("Page.navigate", { url: `${origin}/admin/?emulator=${emulatorMode}&cat=roja&qa=${visit}` });
  await waitFor(`location.search.includes('qa=${visit}') && document.documentElement.dataset.adminReady === 'true'`, "módulo admin");
  await evalJs(`(() => { const form=document.getElementById('formLogin'); form.elements.namedItem('email').value=${JSON.stringify(credentials.email)}; form.elements.namedItem('password').value=${JSON.stringify(credentials.password)}; form.requestSubmit(); return true; })()`);
  await waitFor("document.getElementById('authOverlay').hidden && document.querySelectorAll('#servicesList .service-item').length === 18", "18 trabajos rojos y sesión visible");
  await waitFor("document.querySelectorAll('#dashboardSummary .dashboard-stat').length === 7", "dashboard");
  const widths = [320, 360, 390, 414, 768, 960, 1024, 1280, 1440];
  for (const width of widths) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 414 });
    await pause(100);
    assert.equal(await evalJs("document.documentElement.scrollWidth > innerWidth + 2"), false, `Listado sin desborde ${width}`);
    if (width === 390) await screenshot("admin3-after-list-390.jpg");
  }
  await evalJs("document.querySelector('#servicesList .service-item [data-act=edit]').click()");
  await waitFor("document.body.classList.contains('editor-open')", "editor completo");
  await waitFor("!!document.getElementById('servicePreviewFrame').contentDocument?.querySelector('.serv-card[data-preview-target]')", "tarjeta real en vista previa");
  assert.ok((await evalJs("location.search")).includes("edit="), "URL de edición navegable");
  const before = await evalJs("({price:document.querySelector('#formService [name=price]').value, short:document.querySelector('#formService [name=descriptionShort]').value, id:document.getElementById('formService').dataset.id})");
  const publicBefore = await (await fetch(`${origin}/magia-roja/el-lazo-carmesi/`)).text();
  for (const width of widths) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 414 });
    await pause(100);
    assert.equal(await evalJs("document.documentElement.scrollWidth > innerWidth + 2"), false, `Editor sin desborde ${width}`);
    assert.equal(await evalJs("(() => {const bar=document.querySelector('.editor-savebar').getBoundingClientRect(); return bar.bottom <= innerHeight+2 && bar.top >= -2})()"), true, `Barra visible ${width}`);
    if (width === 390) {
      await screenshot("admin3-after-editor-390.jpg");
      await evalJs("document.querySelector('[data-editor-view=preview]').click()");
      await waitFor("document.getElementById('serviceModal').dataset.view === 'preview'", "vista móvil");
      await screenshot("admin3-after-preview-390.jpg");
      await evalJs("document.querySelector('[data-editor-view=edit]').click()");
    }
    if (width === 1440) await screenshot("admin3-after-editor-1440.jpg");
  }
  const price = 7777;
  const short = "Prueba aislada de edición y publicación del catálogo.";
  await evalJs(`(() => { const form=document.getElementById('formService'); form.elements.namedItem('price').value=${price}; form.elements.namedItem('descriptionShort').value=${JSON.stringify(short)}; form.elements.namedItem('descriptionShort').dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  await waitFor(`document.getElementById('servicePreviewFrame').contentDocument?.querySelector('.serv-desc')?.textContent === ${JSON.stringify(short)}`, "vista previa instantánea");
  await evalJs("(() => {const input=document.getElementById('previewCurrent'); input.checked=true; input.dispatchEvent(new Event('change')); return true})()");
  await waitFor(`document.getElementById('servicePreviewFrame').contentDocument?.querySelector('.serv-desc')?.textContent === ${JSON.stringify(before.short)}`, "comparación con versión visible");
  await evalJs("(() => {const input=document.getElementById('previewCurrent'); input.checked=false; input.dispatchEvent(new Event('change')); const mode=document.getElementById('servicePreviewMode'); mode.value='mobile-detail'; mode.dispatchEvent(new Event('change')); return true})()");
  await waitFor(`document.getElementById('servicePreviewFrame').contentDocument?.querySelector('.seo-lead')?.textContent === ${JSON.stringify(short)}`, "ficha completa en vista previa");
  assert.equal(await evalJs("document.getElementById('servicePreviewFrame').contentDocument?.querySelector('.seo-service-copy p')?.textContent === document.querySelector('#formService [name=descriptionLong]').value"), true);
  if (visualOnly) {
    assert.deepEqual(errors, [], "Sin excepciones JS");
    console.log(JSON.stringify({ result: "PASS_VISUAL", widths, card: true, detail: true, compare: true, screenshots: 4 }));
  } else {
  await evalJs("document.getElementById('formService').requestSubmit()");
  await waitFor("document.getElementById('adminToast').textContent.includes('borrador')", "borrador guardado");
  const firestorePort = emulatorMode === "2" ? 18080 : 8080;
  const base = `http://127.0.0.1:${firestorePort}/v1/projects/demo-cristal-catalog/databases/(default)/documents`;
  const get = async (path) => { const response = await fetch(`${base}/${path}`, { headers: { authorization: "Bearer owner" } }); return response.status === 404 ? null : response.json(); };
  const serviceBeforePublish = await get(`services/${before.id}`);
  const draft = await get(`serviceDrafts/${before.id}`);
  assert.ok(draft, "Borrador privado existe");
  assert.equal(serviceBeforePublish.fields.price.integerValue, before.price, "Publicado intacto tras guardar");
  assert.equal(await (await fetch(`${origin}/magia-roja/el-lazo-carmesi/`)).text(), publicBefore, "Web intacta tras guardar");
  await evalJs("document.getElementById('btnPublishService').click()");
  await waitFor("document.getElementById('adminToast').textContent.includes('Esperando')", "publicación Firestore");
  const serviceAfterPublish = await get(`services/${before.id}`);
  assert.equal(Number(serviceAfterPublish.fields.price.integerValue), price);
  assert.equal(serviceAfterPublish.fields.descriptionShort.stringValue, short);
  assert.equal(await get(`serviceDrafts/${before.id}`), null, "Borrador retirado tras publicar");
  assert.deepEqual(errors, [], "Sin excepciones JS");
  console.log(JSON.stringify({ result: "PASS", widths, serviceId: before.id, originalPrice: before.price, originalShort: before.short, publishedPrice: price, publishedShort: short, screenshots: 4 }));
  }
} finally { socket.close(); }
