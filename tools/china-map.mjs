// 把中国省级行政区的 GeoJSON（阿里云 DataV.GeoAtlas，areas_v3/bound/100000_full.json）转成网页用的 SVG 轮廓，
// 写到 src/data/china-map.json。用法：node tools/china-map.mjs <GeoJSON 文件>
// 主图只画北纬 17° 以北；南海诸岛和十段线画在右下角的小图里。轮廓按像素做了简化（Douglas–Peucker）。
import { readFileSync, writeFileSync } from 'node:fs';
import { albers } from '../src/lib/albers.mjs';

const src = process.argv[2];
if (!src) { console.error('用法：node tools/china-map.mjs <100000_full.json>'); process.exit(1); }
const geo = JSON.parse(readFileSync(src, 'utf8'));
const W = 1000, PAD = 16;

// 主图范围：所有省份在北纬 17° 以北的部分
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const mainRings = [];
for (const f of geo.features) {
  if (!f.properties.adcode || String(f.properties.adcode).includes('_')) continue;
  for (const poly of polysOf(f.geometry)) if (Math.min(...poly[0].map((p) => p[1])) >= 17) mainRings.push(poly[0]);
}
let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
for (const r of mainRings) for (const [lon, lat] of r) { const [x, y] = albers(lon, lat); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const k = (W - 2 * PAD) / (x1 - x0);
let H = Math.ceil((y1 - y0) * k + 2 * PAD);
const T = { k, x: PAD - x0 * k, y: PAD + y1 * k };
const proj = (lon, lat, t = T) => { const [x, y] = albers(lon, lat); return [x * t.k + t.x, -y * t.k + t.y]; };

function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, bi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len; if (d > best) { best = d; bi = i; } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const fmt = (v) => Math.round(v * 2) / 2;   // 半像素精度
function ringPath(ring, t, tol, minArea) {
  let pts = ring.map(([lon, lat]) => proj(lon, lat, t));
  let area = 0; for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; area += a * d - b * c; }
  if (Math.abs(area / 2) < minArea) return '';
  // 闭合的环首尾是同一个点，直接简化会只剩两个点：从离起点最远的点处劈成两段分别简化
  let far = 0, fd = -1;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
  pts = [...simplify(pts.slice(0, far + 1), tol), ...simplify(pts.slice(far), tol).slice(1)];
  if (pts.length < 4) return '';
  return 'M' + pts.map(([x, y]) => fmt(x) + ' ' + fmt(y)).join('L') + 'Z';
}

const provinces = [];
let dash = '';
for (const f of geo.features) {
  const { adcode, name, center } = f.properties;
  if (String(adcode).includes('_JD')) continue;
  let d = '';
  for (const poly of polysOf(f.geometry)) {
    if (Math.min(...poly[0].map((p) => p[1])) < 17) continue;   // 南海诸岛放到小图
    d += ringPath(poly[0], T, 1.0, 2);
  }
  const short = name.replace(/(省|市|特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区)$/, '');
  const [cx, cy] = center ? proj(center[0], center[1]) : [0, 0];
  provinces.push({ adcode: String(adcode), name, short, d, cx: fmt(cx), cy: fmt(cy) });
}

// 南海诸岛小图：经度 106°–123°、纬度 2.5°–24.5° 的范围，缩小后放在右下角
const ib = { lon0: 106, lon1: 123, lat0: 2.5, lat1: 24.5 };
const corners = [[ib.lon0, ib.lat0], [ib.lon1, ib.lat0], [ib.lon0, ib.lat1], [ib.lon1, ib.lat1], [114.5, ib.lat0], [114.5, ib.lat1]].map(([a, b]) => albers(a, b));
const ix0 = Math.min(...corners.map((c) => c[0])), ix1 = Math.max(...corners.map((c) => c[0]));
const iy0 = Math.min(...corners.map((c) => c[1])), iy1 = Math.max(...corners.map((c) => c[1]));
const IW = 132, ik = IW / (ix1 - ix0), IH = Math.round((iy1 - iy0) * ik);
// 小图放在台湾下方，不压住台湾；画布不够高就加高
let twBottom = 0;
for (const f of geo.features) if (String(f.properties.adcode) === '710000') for (const poly of polysOf(f.geometry)) for (const [lon, lat] of poly[0]) twBottom = Math.max(twBottom, proj(lon, lat)[1]);
const box = { x: W - IW - 14, y: Math.max(H - IH - 14, Math.ceil(twBottom) + 14), w: IW, h: IH };
H = Math.max(H, box.y + IH + 14);
const IT = { k: ik, x: box.x - ix0 * ik, y: box.y + iy1 * ik };
let inset = '';
for (const f of geo.features) {
  const code = String(f.properties.adcode);
  for (const poly of polysOf(f.geometry)) {
    const lats = poly[0].map((p) => p[1]), lons = poly[0].map((p) => p[0]);
    if (Math.max(...lats) < ib.lat0 || Math.min(...lats) > ib.lat1 || Math.max(...lons) < ib.lon0 || Math.min(...lons) > ib.lon1) continue;
    const p = ringPath(poly[0], IT, 0.45, 0);
    if (code.includes('_JD')) dash += p; else inset += p;
  }
}
const out = { note: '由 tools/china-map.mjs 从 DataV.GeoAtlas 省级数据生成，不要手改', width: W, height: H, t: T, provinces, inset: { box, t: IT, land: inset, dash } };
writeFileSync('src/data/china-map.json', JSON.stringify(out));
const size = Buffer.byteLength(JSON.stringify(out));
console.log(`地图 ${W}×${H}，${provinces.length} 个省级行政区，${Math.round(size / 1024)} KB → src/data/china-map.json`);
