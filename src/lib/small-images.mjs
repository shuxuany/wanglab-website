// 小图（WebP）的规则：tools/thumbs.mjs 按它生成，页面（site.ts 的 smallSet）按它查找，两边只认这一份。
//
// 小图放在原图旁边的 thumb/ 文件夹里，文件名是「原图名-校验码-宽度.webp」，例如
//   images/members/zhangsan.jpg → images/members/thumb/zhangsan-3f2a1b9c-320.webp
// 校验码由原图内容和下面的尺寸、质量算出来：原图换了，旧小图的名字就对不上，不会被误用；
// 新小图还没生成时，页面直接用原图，不会缺图。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** 各类图片要哪几种宽度（像素）和 WebP 质量；改了这里要重新运行 npm run thumbs */
const RULES = {
  // 成员、校友、导师照片：显示 169～240px 宽，320 给普通屏，512 给手机和高清屏
  photo: { widths: [320, 512], quality: 78 },
  // 相册封面：640 给手机两列的小格和电脑上的小格，960 / 1200 给大格和手机整行
  album: { widths: [640, 960, 1200], quality: 78 },
  // 论文结构图：线条和小字要清楚，只要一种宽度
  paper: { widths: [1200], quality: 78 },
  // 刊头和子页面标题带的校园照片
  banner: { widths: [1200, 1920, 2880], quality: 78 },
};

function ruleOf(rel) {
  if (/^images\/(members|alumni)\//.test(rel)) return RULES.photo;
  if (/^images\/life\//.test(rel)) return RULES.album;
  if (/^images\/papers\//.test(rel)) return RULES.paper;
  return RULES.banner;
}

/** 能不能做小图：站内的 JPG / PNG / WebP，路径里没有空格和逗号（srcset 用它们分隔） */
export const canShrink = (rel) => /^images\/[^\s,]+\.(jpe?g|png|webp)$/i.test(rel ?? '') && !rel.includes('/thumb/');

/** 一张图的小图规则和文件名开头；pub 是 public 文件夹，rel 是 images/… 这样的路径 */
export function smallSpec(pub, rel) {
  const rule = ruleOf(rel);
  const hash = createHash('sha256').update(readFileSync(join(pub, rel))).update(JSON.stringify(rule)).digest('hex').slice(0, 8);
  const cut = rel.lastIndexOf('/');
  return { ...rule, dir: `${rel.slice(0, cut)}/thumb`, prefix: `${rel.slice(cut + 1).replace(/\.[^.]+$/, '')}-${hash}-` };
}

/** 找出一张图已经生成的小图，从窄到宽；没有时返回空数组 */
export function findSmall(pub, rel) {
  if (!canShrink(rel) || !existsSync(join(pub, rel))) return [];
  const { dir, prefix } = smallSpec(pub, rel);
  if (!existsSync(join(pub, dir))) return [];
  return readdirSync(join(pub, dir))
    .filter((f) => f.startsWith(prefix) && /^\d+\.webp$/.test(f.slice(prefix.length)))
    .map((f) => ({ path: `${dir}/${f}`, width: parseInt(f.slice(prefix.length), 10) }))
    .sort((a, b) => a.width - b.width);
}
