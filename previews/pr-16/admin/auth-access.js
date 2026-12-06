export function normalizeAdminEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function adminAccess(user, claims, allowedEmails, emulatorMode = false) {
  const email = normalizeAdminEmail(user?.email);
  if (!user || !email) return "signed-out";
  if (!emulatorMode && !allowedEmails.some((allowed) => normalizeAdminEmail(allowed) === email)) return "email-denied";
  if (claims?.admin !== true) return "claim-denied";
  return "allowed";
}

export function authErrorMessage(error) {
  switch (error?.code) {
    case "auth/invalid-email": return "El correo no tiene un formato válido.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found": return "Correo o contraseña incorrectos.";
    case "auth/too-many-requests": return "Demasiados intentos. Espera unos minutos y vuelve a intentar.";
    case "auth/network-request-failed": return "No se pudo conectar. Revisa tu conexión e intenta de nuevo.";
    default: return "No se pudo iniciar sesión. Intenta de nuevo.";
  }
}
