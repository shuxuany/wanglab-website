// 小图：网站上的照片原图比显示的大得多，这里给它们生成几种宽度的 WebP 小图，页面让浏览器按屏幕选。
//   - 成员、校友、导师照片   public/images/members、alumni
//   - 相册封面               public/images/life/<相册>（cover 字段，否则第一张照片）
//   - 论文结构图             public/images/papers（首页轮播用；点开看的仍是原图）
//   - 刊头的校园照片         site.yaml 的 masthead_image
// 小图都由 public 里已经带水印的图片缩小而来，放在原图旁边的 thumb/ 文件夹；宽度、质量和命名规则在 src/lib/small-images.mjs。
// 已经有的不重做；原图换掉或删掉后，旧小图会删掉。某张图处理失败时只提示，页面会改用原图。
// 用法：npm run thumbs（npm run watermark 之后会自动运行；门户发布前也会运行）
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { parse } from 'yaml';
import { canShrink, smallSpec } from '../src/lib/small-images.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const yaml = (f) => parse(readFileSync(join(root, 'src', 'data', f), 'utf8'));

// ---------- 哪些图要做小图 ----------
const listDir = (dir) => (existsSync(join(pub, dir)) ? readdirSync(join(pub, dir)).map((f) => `${dir}/${f}`) : []);
const covers = (yaml('life.yaml') ?? []).map((a) => a?.cover || (a?.photos ?? []).map((p) => p?.src).find((s) => /\.(jpe?g|png|webp)$/i.test(s ?? '')));
const sources = [
  ...listDir('images/members'),
  ...listDir('images/alumni'),
  ...listDir('images/papers'),
  ...covers,
  yaml('site.yaml')?.masthead_image,
];

// ---------- 生成 ----------
const wanted = new Set();
let made = 0, failed = 0;
for (const rel of new Set(sources)) {
  if (!canShrink(rel) || !existsSync(join(pub, rel))) continue;
  const { widths, quality, dir, prefix } = smallSpec(pub, rel);
  try {
    const { width = 0 } = await sharp(join(pub, rel)).metadata();
    // 原图比要求的窄时按原图宽度做，不放大
    for (const w of new Set(widths.map((x) => Math.min(x, width)))) {
      const out = `${dir}/${prefix}${w}.webp`, file = join(pub, out);
      wanted.add(out);
      if (existsSync(file)) continue;
      const buf = await sharp(join(pub, rel)).resize({ width: w }).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
      mkdirSync(join(pub, dir), { recursive: true });
      // 先写临时文件再改名：中途被打断也不会留下半张图
      writeFileSync(`${file}.tmp`, buf);
      renameSync(`${file}.tmp`, file);
      made++;
    }
  } catch (e) {
    failed++;
    console.warn(`小图生成失败，页面会用原图：${rel}（${e?.message ?? e}）`);
  }
}

// ---------- 清掉用不上的旧小图（只动各个 thumb/ 文件夹） ----------
let removed = 0;
(function sweep(dir) {
  for (const f of readdirSync(join(pub, dir), { withFileTypes: true })) {
    if (!f.isDirectory()) continue;
    const sub = `${dir}/${f.name}`;
    if (f.name !== 'thumb') { sweep(sub); continue; }
    for (const x of readdirSync(join(pub, sub))) if (!wanted.has(`${sub}/${x}`)) { rmSync(join(pub, sub, x), { force: true }); removed++; }
    if (!readdirSync(join(pub, sub)).length) rmdirSync(join(pub, sub));
  }
})('images');
console.log(`小图：新生成 ${made} 张，删掉 ${removed} 张，共 ${wanted.size} 张${failed ? `，失败 ${failed} 张` : ''}`);
