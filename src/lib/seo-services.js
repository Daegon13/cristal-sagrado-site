import { getPublicServices } from "./public-services.js";
import { seoServices, seoServiceDetails } from "../data/seo-services.js";

export function servicePath(service) { return `/magia-${service.category}/${service.slug}/`; }
export function selectedServices(snapshot) {
  const services = getPublicServices(snapshot);
  const ids = new Set();
  return seoServices.map((editorial) => {
    if (ids.has(editorial.id)) throw new Error(`ID SEO duplicado: ${editorial.id}`);
    ids.add(editorial.id);
    const service = services.find((item) => item.id === editorial.id);
    if (!service || !service.active) {
      if (snapshot.version === 1) throw new Error(`Servicio SEO ausente o inactivo: ${editorial.id}`);
      return null;
    }
    if (!service.slug || !service.category) throw new Error(`Ruta SEO inválida: ${editorial.id}`);
    if (!seoServiceDetails[editorial.id]) throw new Error(`Descripción SEO ausente: ${editorial.id}`);
    return { ...editorial, detail: seoServiceDetails[editorial.id], service, path: servicePath(service) };
  }).filter(Boolean);
}
export function selectedServicePaths(snapshot) { return selectedServices(snapshot).map(({ path }) => path); }
export function allServicePages(snapshot) {
  const editorial = new Map(selectedServices(snapshot).map((entry) => [entry.id, entry]));
  const paths = new Set();
  return getPublicServices(snapshot).map((service) => {
    const path = servicePath(service);
    if (paths.has(path)) throw new Error(`Ruta de servicio duplicada: ${path}`);
    paths.add(path);
    const curated = editorial.get(service.id);
    if (curated) return snapshot.version === 2 ? { ...curated, title: service.seo.title, description: service.seo.description } : curated;
    return {
      id: service.id,
      service,
      path,
      title: snapshot.version === 2 ? service.seo.title : `${service.name} | Cristal Sagrado`,
      description: snapshot.version === 2 ? service.seo.description : service.descriptionShort
    };
  });
}
export function relatedServices(snapshot, selected, limit = 3) {
  return selectedServices(snapshot).filter((item) => item.id !== selected.id)
    .sort((a, b) => Number(b.service.category === selected.service.category) - Number(a.service.category === selected.service.category))
    .slice(0, limit);
}
