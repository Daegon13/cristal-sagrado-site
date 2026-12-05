import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import snapshot from "../src/data/generated/services.public.json" with { type: "json" };

const mode = process.argv.find((arg) => arg.startsWith("--mode="))?.split("=")[1] || "after";
const origin = process.env.QA_ORIGIN || "http://127.0.0.1:4322";
const debuggerUrl = process.env.QA_CHROME || "http://127.0.0.1:9232";
const target = (await (await fetch(`${debuggerUrl}/json/list`)).json()).find((item) => item.type === "page");
assert.ok(target, "Chrome QA necesita una pestaña");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});
let nextId = 0;
const pending = new Map();
ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  const job = pending.get(message.id);
  if (!job) return;
  pending.delete(message.id);
  message.error ? job.reject(Error(message.error.message)) : job.resolve(message.result);
});
const call = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await call("Page.enable");
await call("Runtime.enable");
const categories = ["blanca", "roja", "negra", "verde"];
const counts = Object.fromEntries(categories.map((category) => [category, snapshot.services.filter((item) => item.category === category).length]));
const captures = [
  { category: "roja", width: 390, label: "movil-roja" },
  { category: "blanca", width: 768, label: "tablet-blanca" },
  { category: "negra", width: 1280, label: "escritorio-negra" }
];
const navigate = async (category, width) => {
  await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
  await call("Page.navigate", { url: `${origin}/magia-${category}/` });
  await pause(1050);
};
const screenshot = async ({ category, width, label }) => {
  await navigate(category, width);
  if (mode === "after-capture") {
    for (let attempt = 0; attempt < 20; attempt++) {
      if (await evaluate("!!document.querySelector('.serv-card[data-render-source=firestore]')")) break;
      await pause(250);
    }
    assert.equal(await evaluate("!!document.querySelector('.serv-card[data-render-source=firestore]')"), true, `${label}: captura dinámica`);
  }
  await evaluate("(() => { document.documentElement.style.scrollBehavior = 'auto'; const card = document.querySelector('.serv-card'); if (card) window.scrollTo(0, Math.max(0, card.getBoundingClientRect().top + scrollY - 180)); })()");
  await pause(200);
  const { data } = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const folder = new URL(`../docs/evidence/catalog-responsive/${mode === "after-capture" ? "after" : mode}/`, import.meta.url);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL(`${label}.png`, folder), Buffer.from(data, "base64"));
};
try {
  if (mode === "before" || mode === "after-capture") {
    for (const capture of captures) await screenshot(capture);
    console.log("Capturas de referencia: móvil roja, tablet blanca, escritorio negra");
  } else {
    const widths = mode === "dynamic" ? [390, 960, 1280] : [320, 360, 375, 390, 414, 480, 768, 960, 1024, 1280, 1440, 1920];
    for (const width of widths) {
      for (const category of categories) {
        await navigate(category, width);
        if (mode === "dynamic") {
          for (let attempt = 0; attempt < 20; attempt++) {
            if (await evaluate("!!document.querySelector('.serv-card[data-render-source=firestore]')")) break;
            await pause(250);
          }
        }
        const state = await evaluate(`(() => {
          const box = (element) => { const r = element.getBoundingClientRect(); return { x:r.x, y:r.y, right:r.right, bottom:r.bottom, width:r.width, height:r.height }; };
          return {
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            cards: [...document.querySelectorAll('.serv-card[data-id]')].map(card => ({
              id: card.dataset.id, source: card.dataset.renderSource, card: box(card),
              cta: box(card.querySelector('.serv-card-footer .serv-cta')),
              footer: box(card.querySelector('.serv-card-footer')),
              price: card.querySelector('.serv-price')?.textContent,
              href: card.querySelector('.serv-title a')?.pathname,
              hasRemoved: !!card.querySelector('.serv-benefits, .serv-not-for, .serv-long, .serv-toggle, .serv-detail-link, .serv-actions'),
              longName: card.querySelector('.serv-title')?.textContent
            }))
          };
        })()`);
        assert.equal(state.overflow, false, `${width} ${category}: desbordamiento horizontal`);
        assert.equal(state.cards.length, counts[category], `${width} ${category}: cantidad de trabajos`);
        for (const card of state.cards) {
          if (mode === "dynamic") assert.equal(card.source, "firestore", `${width} ${category} ${card.id}: render dinámico`);
          const { cta } = card;
          assert.ok(cta.height >= 43.5, `${width} ${category} ${card.id}: área táctil`);
          assert.ok(cta.right <= card.card.right + 1, `${width} ${category} ${card.id}: CTA fuera de la ficha`);
          assert.ok(Math.abs(cta.width - card.footer.width) < 2, `${width} ${category} ${card.id}: CTA no ocupa el ancho`);
          assert.equal(card.hasRemoved, false, `${width} ${category} ${card.id}: bloque retirado reapareció`);
          assert.ok(card.href?.includes(`/magia-${category}/`), `${width} ${category} ${card.id}: enlace del nombre`);
          assert.ok(card.price?.startsWith("$"), `${width} ${category} ${card.id}: precio`);
        }
        console.log(`${width}px magia-${category}: ${state.cards.length} fichas OK`);
      }
    }
    if (mode === "after") for (const capture of captures) await screenshot(capture);
    await navigate("roja", 390);
    if (mode === "dynamic") {
      for (let attempt = 0; attempt < 20; attempt++) {
        if (await evaluate("!!document.querySelector('.serv-card[data-render-source=firestore]')")) break;
        await pause(250);
      }
    }
    const interaction = await evaluate(`(() => {
      const card = document.querySelector('.serv-card');
      const search = document.querySelector('#buscador-servicios');
      const cta = card.querySelector('.serv-cta');
      const title = card.querySelector('.serv-title a');
      const events = []; window.umami = { track: (name, data) => events.push({name, data}) };
      cta.addEventListener('click', event => event.preventDefault(), {once:true});
      title.addEventListener('click', event => event.preventDefault(), {once:true});
      cta.click(); title.click();
      search.value = 'zz-no-existe-zz'; search.dispatchEvent(new Event('input'));
      const filtered = [...document.querySelectorAll('.serv-card')].every(item => item.hidden);
      search.value = ''; search.dispatchEvent(new Event('input'));
      title.focus();
      return { filtered, restored: [...document.querySelectorAll('.serv-card')].every(item => !item.hidden),
        events: events.map(item => item.name),
        detailHref: title.href, ctaHref: cta.href };
    })()`);
    assert.equal(interaction.filtered, true);
    assert.equal(interaction.restored, true);
    await call("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await call("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    const focus = await evaluate("({ ctaFocused: document.activeElement?.classList.contains('serv-cta'), outline: getComputedStyle(document.activeElement).outlineStyle })");
    assert.equal(focus.ctaFocused, true, "Tab llega al CTA");
    assert.notEqual(focus.outline, "none", "Foco visible por teclado");
    for (const event of ["wa_direct_outbound", "wa_outbound", "service_wa", "service_detail"]) {
      assert.equal(interaction.events.filter((name) => name === event).length, 1, `${event}: exactamente un evento`);
    }
    assert.ok(interaction.ctaHref.startsWith("https://wa.me/"));
    const detail = await fetch(interaction.detailHref);
    assert.equal(detail.status, 200);
    const html = await detail.text();
    assert.ok(html.includes("Características y finalidades simbólicas") && html.includes("No orientado a"));
    assert.ok(!html.includes("Sobre este trabajo") && !html.includes("seo-service-copy"));
    console.log("Búsqueda, foco, CTA, enlace del nombre y eventos OK");
  }
} finally {
  ws.close();
}
