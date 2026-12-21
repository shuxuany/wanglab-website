// 相册封面缩略图：团队生活页和首页的相册封面只显示几百像素宽，原图是 1600px（每张三四百 KB）。
// 给每个相册的封面（cover 字段，否则第一张照片）生成 960px 宽的缩略图：
//   public/images/life/<相册>/01.jpg → public/images/life/<相册>/thumb/01.jpg
// 缩略图由 public 里已经带水印的照片缩小而来；页面上用 srcset 让浏览器按屏幕选缩略图或原图。
// 不再是封面的旧缩略图会删掉。用法：npm run thumbs（npm run watermark 之后会自动运行；门户发布前也会运行）
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { createRequire } from 'node:module';

const root = join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const require = createRequire(join(root, 'package.json'));
const YAML = require('yaml');
const sharp = require('sharp');
export const THUMB_W = 960;
export const thumbOf = (src) => src.replace(/^(images\/life\/.+\/)([^/]+)$/, '$1thumb/$2');

const life = YAML.parse(readFileSync(join(root, 'src/data/life.yaml'), 'utf8')) ?? [];
const pub = join(root, 'public');
const wanted = new Set();
let made = 0;
for (const a of life) {
  const cover = a.cover || (a.photos ?? []).map((p) => p?.src).find((s) => /\.(jpe?g|png|webp)$/i.test(s ?? ''));
  if (!cover || !/^images\/life\//.test(cover)) continue;
  const src = join(pub, cover), dst = join(pub, thumbOf(cover));
  if (!existsSync(src)) continue;
  wanted.add(relative(pub, dst).replace(/\\/g, '/'));
  if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
  const meta = await sharp(src).metadata();
  if ((meta.width ?? 0) <= THUMB_W * 1.15) { wanted.delete(relative(pub, dst).replace(/\\/g, '/')); continue; }   // 原图本来就小，不用缩略图
  mkdirSync(dirname(dst), { recursive: true });
  await sharp(src).resize({ width: THUMB_W }).jpeg({ quality: 80, mozjpeg: true }).toFile(dst);
  made++;
}
// 清掉不再是封面的缩略图
let removed = 0;
const lifeDir = join(pub, 'images', 'life');
if (existsSync(lifeDir)) for (const album of readdirSync(lifeDir)) {
  const td = join(lifeDir, album, 'thumb');
  if (!existsSync(td) || !statSync(td).isDirectory()) continue;
  for (const f of readdirSync(td)) {
    const rel = relative(pub, join(td, f)).replace(/\\/g, '/');
    if (!wanted.has(rel)) { rmSync(join(td, f), { force: true }); removed++; }
  }
  if (!readdirSync(td).length) rmSync(td, { recursive: true, force: true });
}
console.log(`相册封面缩略图：新生成 ${made} 张，删掉 ${removed} 张，共 ${wanted.size} 张`);
