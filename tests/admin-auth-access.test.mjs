import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAdminEmail, adminAccess, authErrorMessage } from "../admin/auth-access.js";

const allowed = ["damgmarin13@gmail.com", "mayadalucia@gmail.com"];

test("los dos correos autorizados necesitan claim booleano admin", () => {
  for (const email of allowed) {
    assert.equal(adminAccess({ email: `  ${email.toUpperCase()}  ` }, { admin: true }, allowed), "allowed");
    assert.equal(adminAccess({ email }, { admin: "true" }, allowed), "claim-denied");
    assert.equal(adminAccess({ email }, {}, allowed), "claim-denied");
  }
});

test("anónimo y otras cuentas no abren el panel", () => {
  assert.equal(adminAccess(null, { admin: true }, allowed), "signed-out");
  assert.equal(adminAccess({ email: "visitor@example.com" }, { admin: true }, allowed), "email-denied");
  assert.equal(normalizeAdminEmail("  MAYADALUCIA@GMAIL.COM "), "mayadalucia@gmail.com");
});

test("errores de credenciales, permisos y conexión se distinguen", () => {
  assert.match(authErrorMessage({ code: "auth/invalid-credential" }), /contraseña/);
  assert.match(authErrorMessage({ code: "auth/network-request-failed" }), /conexión/);
  assert.doesNotMatch(authErrorMessage({ code: "auth/network-request-failed" }), /contraseña/);
});
