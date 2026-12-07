import { isDeepStrictEqual } from "node:util";

export const equal = isDeepStrictEqual;

export function firestoreUpdateStamp(timestamp) {
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?Z$/.exec(timestamp);
  if (!match) throw new Error("Marca de actualización Firestore inválida");
  const seconds = Date.parse(`${match[1]}Z`) / 1000;
  if (!Number.isSafeInteger(seconds)) throw new Error("Marca de actualización Firestore fuera de rango");
  return `${seconds}.${Number((match[2] || "").padEnd(9, "0"))}`;
}

// El recibo solo puede describir los 52 documentos de este corte inicial.
export function matchesMigratedCatalog(state, source, before, migratedAt) {
  if (state.services.length !== 52 || state.paths.length !== 52 || state.history.length !== 52 || state.drafts.length !== 0) return false;
  return source.every(({ id, data }) => {
    const previous = before.services.find((item) => item.id === id);
    const path = state.paths.find((item) => item.id === `${data.category}_${data.slug}`);
    const history = state.history.find((item) => item.parentId === id && item.id === "1");
    return equal(state.services.find((item) => item.id === id)?.data, data)
      && equal(path?.data, { id })
      && equal(history?.data, { content: data, legacy: previous?.data, actor: "migration", action: "migration", at: migratedAt });
  });
}
