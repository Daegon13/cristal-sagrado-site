import { collection, doc, getDoc, getDocs, runTransaction } from "firebase/firestore";

const categories = new Set(["roja", "blanca", "negra", "verde"]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateDraft(data) {
  if (!data || !data.name?.trim() || data.name.length > 200 || !categories.has(data.category) || !slugPattern.test(data.slug || "")) throw new Error("Revisá el nombre y la dirección permanente del trabajo");
  if (!data.descriptionShort?.trim() || !data.descriptionLong?.trim()) throw new Error("Completá la descripción del catálogo y la ficha antes de publicar");
  if (data.descriptionShort.length > 4000 || data.descriptionLong.length > 12000) throw new Error("Una descripción supera el largo permitido");
  if (data.price !== null && (!Number.isFinite(data.price) || data.price < 0)) throw new Error("Revisá el precio");
  if (data.duration !== null && data.duration !== undefined && (!Number.isFinite(data.duration) || data.duration < 0 || data.duration > 365)) throw new Error("La duración debe estar entre 0 y 365 días");
  if (!Number.isInteger(data.order) || data.order < 0 || data.order > 1000) throw new Error("No se pudo guardar el orden de este trabajo");
  for (const field of ["intent", "benefits", "idealFor", "notFor", "tags", "images"]) {
    const limit = field === "images" ? 10 : 20;
    if (!Array.isArray(data[field]) || data[field].length > limit || data[field].some((value) => typeof value !== "string")) throw new Error(`Revisá la lista de ${field === "images" ? "imágenes" : "etiquetas o características"}`);
  }
  if (data.images.some((value) => { try { return new URL(value).protocol !== "https:"; } catch { return true; } })) throw new Error("Las imágenes necesitan una dirección HTTPS válida");
  if (!data.seo || typeof data.seo.title !== "string" || !data.seo.title.trim() || data.seo.title.length > 120 || typeof data.seo.description !== "string" || data.seo.description.length > 300) throw new Error("Revisá cómo aparece este trabajo en buscadores");
  if (typeof data.ctaText !== "string" || data.ctaText.length > 500) throw new Error("El mensaje de consulta es demasiado largo");
  return data;
}

export async function saveDraft(db, id, data, { expectedVersion } = {}) {
  const serviceRef = doc(db, "services", id);
  const draftRef = doc(db, "serviceDrafts", id);
  return runTransaction(db, async (tx) => {
    const published = await tx.get(serviceRef);
    const draft = await tx.get(draftRef);
    const version = published.exists() ? (published.data().version || 0) : 0;
    if (expectedVersion !== undefined && version !== expectedVersion) throw new Error("El publicado cambió mientras editabas. Volvé a cargar el trabajo.");
    if (draft.exists() && draft.data().baseVersion !== version) throw new Error("El publicado cambió desde el borrador. Revisá antes de guardar.");
    const original = published.exists() ? published.data() : {};
    if (published.exists() && (data.slug !== original.slug || data.category !== original.category)) throw new Error("La URL publicada es permanente. Creá otro trabajo para usar otra URL.");
    tx.set(draftRef, { content: { ...original, ...data, id }, baseVersion: version, savedAt: new Date().toISOString() });
    return { id, baseVersion: version };
  });
}

export async function discardDraft(db, id) {
  const draftRef = doc(db, "serviceDrafts", id);
  return runTransaction(db, async (tx) => {
    const draft = await tx.get(draftRef);
    if (draft.exists()) tx.delete(draftRef);
  });
}

export async function publishDraft(db, id, actor) {
  const serviceRef = doc(db, "services", id);
  const draftRef = doc(db, "serviceDrafts", id);
  return runTransaction(db, async (tx) => {
    const draft = await tx.get(draftRef);
    const previous = await tx.get(serviceRef);
    if (!draft.exists()) throw new Error("No hay borrador para publicar");
    const content = validateDraft(draft.data().content);
    const currentVersion = previous.exists() ? (previous.data().version || 0) : 0;
    if (currentVersion !== draft.data().baseVersion) throw new Error("Otro cambio se publicó mientras editabas. Revisá el borrador.");
    const pathRef = doc(db, "servicePaths", `${content.category}_${content.slug}`);
    const path = await tx.get(pathRef);
    if (path.exists() && path.data().id !== id) throw new Error("La URL ya pertenece a otro trabajo");
    if (previous.exists() && (previous.data().slug !== content.slug || previous.data().category !== content.category)) throw new Error("No se puede cambiar una URL publicada");
    const nextVersion = currentVersion + 1;
    const now = new Date().toISOString();
    const published = { ...content, id, active: true, status: "published", version: nextVersion, currency: content.currency || "UYU", createdAt: previous.exists() ? previous.data().createdAt || now : now, updatedAt: now };
    tx.set(pathRef, { id });
    tx.set(serviceRef, published);
    tx.set(doc(db, "serviceHistory", id, "versions", String(nextVersion)), { content: published, actor, action: "publish", at: now });
    tx.delete(draftRef);
    return nextVersion;
  });
}

export async function changePublication(db, id, status, actor) {
  if (!["unpublished", "archived"].includes(status)) throw new Error("Estado inválido");
  const serviceRef = doc(db, "services", id);
  return runTransaction(db, async (tx) => {
    const previous = await tx.get(serviceRef);
    if (!previous.exists()) throw new Error("Trabajo inexistente");
    const version = (previous.data().version || 0) + 1;
    const now = new Date().toISOString();
    const content = { ...previous.data(), status, active: false, version, updatedAt: now };
    tx.set(serviceRef, content);
    tx.set(doc(db, "serviceHistory", id, "versions", String(version)), { content, actor, action: status, at: now });
    return version;
  });
}

export async function reorderServices(db, orderedIds, category, actor) {
  if (!Array.isArray(orderedIds) || !orderedIds.length || new Set(orderedIds).size !== orderedIds.length) throw new Error("Orden inválido");
  return runTransaction(db, async (tx) => {
    const services = await Promise.all(orderedIds.map((id) => tx.get(doc(db, "services", id))));
    const drafts = await Promise.all(orderedIds.map((id) => tx.get(doc(db, "serviceDrafts", id))));
    if (services.some((item) => !item.exists() || item.data().category !== category)) throw new Error("La lista cambió; recargá antes de ordenar");
    const now = new Date().toISOString();
    services.forEach((item, index) => {
      const id = orderedIds[index];
      const previous = item.data();
      const order = index + 1;
      if (previous.order === order) return;
      const content = { ...previous, order, version: previous.version + 1, updatedAt: now };
      tx.set(item.ref, content);
      tx.set(doc(db, "serviceHistory", id, "versions", String(content.version)), { content, actor, action: "reorder", at: now });
      if (drafts[index].exists()) {
        const draft = drafts[index].data();
        if (draft.baseVersion !== previous.version) throw new Error("Un borrador quedó desactualizado; revisalo antes de ordenar");
        tx.set(drafts[index].ref, { ...draft, content: { ...draft.content, order }, baseVersion: content.version });
      }
    });
  });
}

export async function restoreVersion(db, id, version, actor) {
  const versionRef = doc(db, "serviceHistory", id, "versions", String(version));
  const serviceRef = doc(db, "services", id);
  const draftRef = doc(db, "serviceDrafts", id);
  return runTransaction(db, async (tx) => {
    const old = await tx.get(versionRef);
    const current = await tx.get(serviceRef);
    if (!old.exists() || !current.exists()) throw new Error("Versión inexistente");
    if (old.data().content.slug !== current.data().slug || old.data().content.category !== current.data().category) throw new Error("La restauración cambiaría la URL");
    tx.set(draftRef, { content: old.data().content, baseVersion: current.data().version || 0, savedAt: new Date().toISOString(), restoredBy: actor });
  });
}

export async function listHistory(db, id) {
  const snap = await getDocs(collection(db, "serviceHistory", id, "versions"));
  return snap.docs.map((item) => ({ version: Number(item.id), ...item.data() })).sort((a, b) => b.version - a.version);
}

export async function loadDraft(db, id) {
  const snap = await getDoc(doc(db, "serviceDrafts", id));
  return snap.exists() ? snap.data() : null;
}
