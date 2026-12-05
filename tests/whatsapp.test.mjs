import assert from "node:assert/strict";
import { WHATSAPP_NUMBER, validCase, buildWhatsappMessage, buildWhatsappUrl, buildDirectServiceUrl } from "../assets/js/whatsapp.js";
import { buildServiceWhatsappUrl } from "../assets/js/service-helpers.js";
import { buildServiceWhatsappPreviewUrl } from "../admin/service-form-helpers.js";

const caseText = "Necesito orientación sobre mi situación.";
assert.equal(WHATSAPP_NUMBER, "59896106373");
for (const value of ["", "   ", ".", "hola", ".................", "hola!!!!!!!!!!!!!!"]) {
  assert.equal(validCase(value), false);
  assert.throws(() => buildWhatsappMessage({ caseText: value }));
}
assert.equal(validCase(`  ${caseText}  `), true);
assert.equal(buildWhatsappMessage({ serviceName: "Tarot", caseText }), `Hola Luz, llego desde la web de Cristal Sagrado.\nQuiero consultar por Tarot.\n\nMi situación es:\n${caseText}`);
assert.equal(buildWhatsappMessage({ caseText }), `Hola Luz, llego desde la web de Cristal Sagrado.\n\nMi situación es:\n${caseText}`);
assert.match(buildWhatsappMessage({ intent: "Tarot", caseText }), /Quiero consultar por Tarot\./);
assert.match(buildWhatsappMessage({ category: "verde", caseText }), /Quiero consultar por magia verde\./);
assert.equal(buildWhatsappMessage({ serviceName: "Tarot", ctaText: "Hola especial", caseText }), `Hola especial\n\nMi situación es:\n${caseText}`);
const special = "Tengo dudas sobre amor & trabajo\n¿Qué puedo hacer?";
const url = buildWhatsappUrl(buildWhatsappMessage({ serviceName: "Tarot & amor", caseText: special }));
assert.equal(new URL(url).host, "wa.me");
assert.equal(new URL(url).pathname, `/${WHATSAPP_NUMBER}`);
assert.match(url, /%0A/);
assert.match(url, /%26/);
assert.match(url, /%C2%BF/);
assert.equal(new URL(url).searchParams.get("text"), buildWhatsappMessage({ serviceName: "Tarot & amor", caseText: special }));
assert.equal(new URL(buildServiceWhatsappUrl({ name: "Tarot", ctaText: "Hola especial" }, caseText)).searchParams.get("text"), `Hola especial\n\nMi situación es:\n${caseText}`);
assert.equal(new URL(buildServiceWhatsappPreviewUrl({ name: "Tarot" })).pathname, `/${WHATSAPP_NUMBER}`);
assert.equal(new URL(buildServiceWhatsappPreviewUrl({ name: "Tarot" })).searchParams.get("text"), new URL(buildDirectServiceUrl("Tarot")).searchParams.get("text"));
assert.equal(new URL(buildServiceWhatsappPreviewUrl({ name: "Tarot", ctaText: "Consulta personalizada" })).searchParams.get("text"), "Consulta personalizada");
assert.equal(buildDirectServiceUrl(""), null);
assert.equal(buildDirectServiceUrl(" "), null);
const direct = new URL(buildDirectServiceUrl("Encuentro & Reencuentro 💌"));
assert.equal(direct.pathname, `/${WHATSAPP_NUMBER}`);
assert.match(direct.searchParams.get("text"), /Quiero consultar por Encuentro & Reencuentro\./);
assert.doesNotMatch(direct.searchParams.get("text"), /Mi situación es:|garantizado/i);
assert.match(new URL(buildDirectServiceUrl("Limpieza\nprivada")).searchParams.get("text"), /Limpieza privada/);
console.log("whatsapp flow ok");
