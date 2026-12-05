import { SITE } from "../lib/constants";
import snapshot from "../data/generated/services.public.json";
import { allServicePages } from "../lib/seo-services.js";
import { seoGuides } from "../data/seo-guides.js";
import { books } from "../data/books";

export function GET() {
  const staticPaths = Object.keys(import.meta.glob("./**/index.astro"))
    .map((file) => file === "./index.astro" ? "/" : `/${file.slice(2, -"index.astro".length)}`)
    .filter((path) => !path.includes("[") );
  const paths = [...new Set([...staticPaths, ...allServicePages(snapshot).map((entry) => entry.path), ...seoGuides.map((guide) => `/guias/${guide.slug}/`), ...books.map((book) => `/libros/${book.slug}/`)])]
    .sort((a, b) => a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b));
  const urls = paths.map((path) => `  <url><loc>${new URL(path, SITE.origin)}</loc></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
