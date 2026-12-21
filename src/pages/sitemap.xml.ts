// 网站地图：列出所有中英文页面（不含 404），给搜索引擎看。页面从 src/pages 里的 .astro 文件自动得出，加页面不用改这里。
import type { APIRoute } from 'astro';

const routes = Object.keys(import.meta.glob('./**/*.astro'))
  .map((p) => p.replace(/^\.\//, '').replace(/\.astro$/, '').replace(/(^|\/)index$/, ''))
  .filter((p) => !/(^|\/)404$/.test(p) && !p.includes('['))
  .sort();
const zhRoutes = routes.filter((p) => p !== 'en' && !p.startsWith('en/'));

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const url = (p: string) => new URL(base + (p ? p + '/' : ''), site).href;
  const enOf = (p: string) => (p ? 'en/' + p : 'en');
  const today = new Date().toISOString().slice(0, 10);
  const entry = (p: string, zh: string) => {
    const en = enOf(zh);
    const alt = routes.includes(en)
      ? `\n    <xhtml:link rel="alternate" hreflang="zh-CN" href="${url(zh)}"/>\n    <xhtml:link rel="alternate" hreflang="en" href="${url(en)}"/>`
      : '';
    return `  <url>\n    <loc>${url(p)}</loc>\n    <lastmod>${today}</lastmod>${alt}\n  </url>`;
  };
  const body = [
    ...zhRoutes.map((p) => entry(p, p)),
    ...zhRoutes.filter((p) => routes.includes(enOf(p))).map((p) => entry(enOf(p), p)),
  ].join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
