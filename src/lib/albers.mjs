// 中国地图用的 Albers 等积圆锥投影（中央经线 105°E，标准纬线 25°N、47°N）。
// tools/china-map.mjs 生成地图轮廓、src/components/AlumniMap.astro 放城市点都用它，保证位置对得上。
const R = Math.PI / 180;
export function albers(lon, lat, { lon0 = 105, lat1 = 25, lat2 = 47, lat0 = 0 } = {}) {
  const n = (Math.sin(lat1 * R) + Math.sin(lat2 * R)) / 2;
  const C = Math.cos(lat1 * R) ** 2 + 2 * n * Math.sin(lat1 * R);
  const rho0 = Math.sqrt(C - 2 * n * Math.sin(lat0 * R)) / n;
  const rho = Math.sqrt(C - 2 * n * Math.sin(lat * R)) / n;
  const th = n * (lon - lon0) * R;
  return [rho * Math.sin(th), rho0 - rho * Math.cos(th)];
}
// 地图数据里存了缩放参数 t = { k, x, y }：屏幕坐标 = (投影 x * k + x, -投影 y * k + y)
export function toScreen(lon, lat, t) {
  const [x, y] = albers(lon, lat);
  return [x * t.k + t.x, -y * t.k + t.y];
}
