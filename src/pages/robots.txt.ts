// robots.txt：允许收录，并指明网站地图的位置。
// 注意：网站放在 GitHub Pages 的子路径下时，搜索引擎只认域名根目录的 robots.txt，这个文件要等迁到自有域名后才起作用；
// 网站地图可以先在百度搜索资源平台 / Google Search Console 里手动提交。
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL(base + 'sitemap.xml', site).href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
