// Isolated browser QA. Uses only fictional users in the local Auth emulator.
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:4322";
const debuggerUrl = process.env.QA_CHROME || "http://127.0.0.1:9236";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || !/^http:\/\/127\.0\.0\.1:\d+$/.test(debuggerUrl)) throw new Error("QA solo local.");
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:19099";
const auth = getAuth(initializeApp({ projectId: "demo-cristal-catalog" }, `hotfix-${randomUUID()}`));
const suffix = randomUUID().slice(0, 12);
const password = randomBytes(24).toString("hex");
const created = [];
const targets = await (await fetch(`${debuggerUrl}/json/list`)).json();
const target = targets.find((item) => item.type === "page" && item.url === "about:blank") || targets.find((item) => item.type === "page");
assert.ok(target, "Chrome QA sin pestaña");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
let id = 0;
const pending = new Map();
let firestoreRequests = 0;
ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Network.requestWillBeSent" && /:18080\//.test(message.params.request.url)) firestoreRequests++;
  if (!pending.has(message.id)) return;
  const job = pending.get(message.id);
  pending.delete(message.id);
  message.error ? job.reject(new Error(message.error.message)) : job.resolve(message.result);
});
const call = (method, params = {}) => new Promise((resolve, reject) => {
  const next = ++id;
  pending.set(next, { resolve, reject });
  ws.send(JSON.stringify({ id: next, method, params }));
});
const evaluate = async (expression) => {
  const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const waitFor = async (expression, label) => {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timeout: ${label}; estado=${await evaluate("document.getElementById('authMsg')?.textContent")}`);
};
const login = async (email) => {
  await evaluate(`(() => { const f=document.getElementById('formLogin'); f.elements.namedItem('email').value=${JSON.stringify(email)}; f.elements.namedItem('password').value=${JSON.stringify(password)}; f.requestSubmit(); return true; })()`);
};
try {
  const diego = await auth.createUser({ email: `diego.qa.${suffix}@example.invalid`, password });
  created.push(diego.uid);
  const lucia = await auth.createUser({ email: `lucia.qa.${suffix}@example.invalid`, password });
  created.push(lucia.uid);
  await auth.setCustomUserClaims(diego.uid, { admin: true, preserved: "qa" });
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Network.enable");
  await call("Page.navigate", { url: `${origin}/admin/?emulator=2` });
  await waitFor("document.documentElement.dataset.adminReady === 'true'", "módulo Admin");
  await waitFor("document.body.classList.contains('auth-locked')", "visitante bloqueado");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.container')).display"), "none");
  assert.equal(firestoreRequests, 0, "visitante sin lecturas privadas");
  for (const width of [320, 390, 1440]) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
    const box = await evaluate("(() => {const r=document.querySelector('.auth__card').getBoundingClientRect(); return {left:r.left,right:r.right,center:r.left+r.width/2,viewport:innerWidth/2,centerY:r.top+r.height/2,viewportY:innerHeight/2};})()");
    assert.ok(box.left >= 15 && box.right <= width - 15, `márgenes a ${width}px`);
    assert.ok(Math.abs(box.center - box.viewport) < 2, `centrado a ${width}px`);
    assert.ok(Math.abs(box.centerY - box.viewportY) < 2, `centrado vertical a ${width}px`);
    if (width === 390) {
      const shot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      await mkdir(resolve(".local", "auth-recovery"), { recursive: true });
      await writeFile(resolve(".local", "auth-recovery", "login-390.png"), Buffer.from(shot.data, "base64"));
    }
  }
  await login(diego.email.toUpperCase());
  await waitFor("!document.body.classList.contains('auth-locked')", "Diego QA autorizado");
  assert.equal(await evaluate("document.getElementById('userEmail').textContent"), diego.email);
  await evaluate("document.getElementById('btnLogout').click()");
  await waitFor("document.body.classList.contains('auth-locked')", "logout bloquea panel");
  await login(lucia.email);
  await waitFor("document.getElementById('authMsg').textContent.includes('permiso de administración')", "Lucía QA sin claim rechazada");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.container')).display"), "none");
  await auth.setCustomUserClaims(lucia.uid, { admin: true, preserved: "qa" });
  await login(lucia.email);
  await waitFor("!document.body.classList.contains('auth-locked')", "Lucía QA autorizada tras renovar token");
  assert.equal(await evaluate("document.getElementById('userEmail').textContent"), lucia.email);
  await evaluate("document.getElementById('btnLogout').click()");
  await waitFor("document.body.classList.contains('auth-locked')", "segundo logout");
  console.log("QA local: anónimo bloqueado, dos cuentas ficticias, claim ausente/revalidado, logout y login, centrado 320/390/1440.");
} finally {
  ws.close();
  for (const uid of created) await auth.deleteUser(uid);
}
