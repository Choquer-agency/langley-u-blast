import { pages } from "../data/pages.js";
export function GET({ site }) {
  const entries = pages
    .map((page) => `<url><loc>${new URL(page.path, site)}</loc></url>`)
    .join("");
  return new Response(
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`,
    { headers: { "Content-Type": "application/xml" } },
  );
}
