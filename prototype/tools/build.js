// Builds almaty.json (map data in local pixels, 1 px = 2 m) from Overpass output.
const fs = require('fs');
const [,, inFile, outFile] = process.argv;
const d = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const LON0 = 76.9350, LAT0 = 43.2670, LON1 = 76.9670, LAT1 = 43.2500;
const MX = 81068 / 2, MY = 111132 / 2;
const W = Math.round((LON1 - LON0) * MX), H = Math.round((LAT0 - LAT1) * MY);
const P = g => [Math.round((g.lon - LON0) * MX), Math.round((LAT0 - g.lat) * MY)];
let seed = 42; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function simplify(pts, tol) {
  const out = [];
  for (const p of pts) { const l = out[out.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) >= tol) out.push(p); }
  const last = pts[pts.length - 1]; const l = out[out.length - 1];
  if (l && (l[0] !== last[0] || l[1] !== last[1])) out.push(last);
  return out;
}
const pathOf = (pts, close) => 'M' + pts.map(p => p[0] + ' ' + p[1]).join('L') + (close ? 'Z' : '');
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const area = poly => { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]); return Math.abs(a / 2); };
const inView = pts => pts.some(p => p[0] > -50 && p[0] < W + 50 && p[1] > -50 && p[1] < H + 50);

const roads = { major: [], minor: [], service: [], ped: [] };
const roadLines = []; // {cls, name, pts}
const b3 = [], g3 = [], r3 = [];
const bld = [], green = [], water = [], rivers = [], parks = [], woods = [], rows = [], nodes = [];
const MAJOR = /^(trunk|primary|secondary)$/, MINOR = /^(tertiary|residential|unclassified|living_street)$/;

for (const e of d.elements) {
  const t = e.tags || {};
  if (e.type === 'node') { if (t.natural === 'tree') nodes.push(P(e)); continue; }
  let geoms = [];
  if (e.type === 'way' && e.geometry) geoms = [e.geometry];
  if (e.type === 'relation' && e.members) geoms = e.members.filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry);
  for (const g of geoms) {
    const pts0 = g.map(P);
    if (!inView(pts0)) continue;
    const name = t['name:ru'] || t.name || '';
    if (t.highway) {
      const pts = simplify(pts0, 3);
      const cls = MAJOR.test(t.highway) ? 'major' : MINOR.test(t.highway) ? 'minor' : t.highway === 'pedestrian' ? 'ped' : 'service';
      roads[cls].push(pathOf(pts));
      roadLines.push({ cls, name, pts });
      if (cls === 'major' || cls === 'minor') r3.push([cls === 'major' ? 1 : 0, pts.flat()]);
    } else if (t.building) {
      const pts = simplify(pts0, 2); if (pts.length >= 3) {
        bld.push(pathOf(pts, true));
        const bt = t.building; let lv = parseFloat(t['building:levels']);
        if (!(lv > 0)) lv = /apartments|residential|dormitory/.test(bt) ? 5 : /commercial|office|retail|hotel/.test(bt) ? 6 : /house|garage|garages|shed|kiosk|roof/.test(bt) ? 1 : 3;
        b3.push([Math.min(40, Math.round(lv)), pts.flat()]);
      }
    } else if (t.waterway) {
      const pts = simplify(pts0, 3); rivers.push({ n: name, d: pathOf(pts), w: t.waterway === 'river' ? 9 : 4 });
    } else if (t.natural === 'water') {
      const pts = simplify(pts0, 2); if (pts.length >= 3) water.push(pathOf(pts, true));
    } else if (t.natural === 'tree_row') {
      rows.push(pts0);
    } else if (t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'recreation_ground') {
      const pts = simplify(pts0, 2); if (pts.length < 3) continue;
      parks.push({ n: name, poly: pts, a: area(pts) });
    } else if (t.natural === 'wood' || t.landuse === 'forest' || t.natural === 'scrub') {
      const pts = simplify(pts0, 2); if (pts.length < 3) continue;
      woods.push(pts); green.push(pathOf(pts, true)); g3.push(simplify(pts, 4).flat());
    } else if (t.landuse === 'grass' || t.landuse === 'meadow') {
      const pts = simplify(pts0, 2); if (pts.length >= 3) { green.push(pathOf(pts, true)); if (area(pts) > 150) g3.push(simplify(pts, 4).flat()); }
    }
  }
}

// ---- trees: real positions (OSM nodes, tree rows, woods), species assigned later on the page
const trees = [];
const parkOf = (x, y) => { let best = null; for (const p of parks) if (p.n && inPoly(x, y, p.poly) && (!best || p.a < best.a)) best = p; return best; };
const pushTree = (x, y, ctx) => { if (x < 2 || y < 2 || x > W - 2 || y > H - 2) return; trees.push([Math.round(x), Math.round(y), ctx]); };
for (const [x, y] of nodes) pushTree(x, y, 0); // 0 = отдельное дерево OSM
for (const r of rows) for (let i = 0; i < r.length - 1; i++) {
  const [x0, y0] = r[i], [x1, y1] = r[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
  for (let s = rnd() * 4; s < L; s += 7 + rnd() * 3) pushTree(x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, 1); // 1 = аллея вдоль улицы/арыка
}
for (const w of woods) {
  const xs = w.map(p => p[0]), ys = w.map(p => p[1]);
  const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
  const n = Math.min(400, Math.round(area(w) / 150));
  for (let k = 0, tries = 0; k < n && tries < n * 6; tries++) {
    const x = bx + rnd() * bw, y = by + rnd() * bh;
    if (inPoly(x, y, w)) { pushTree(x, y, 2); k++; } // 2 = зелёный массив / парк
  }
}
// thin overly dense clusters (grid 5px)
const seen = new Set(), T = [];
for (const t of trees) { const k = Math.round(t[0] / 5) + ':' + Math.round(t[1] / 5); if (seen.has(k)) continue; seen.add(k); T.push(t); }

// ---- named parks (labels + polygons for "in park" tests)
const namedParks = parks.filter(p => p.n && p.a > 1500).map(p => {
  const xs = p.poly.map(q => q[0]), ys = p.poly.map(q => q[1]);
  return { n: p.n, d: pathOf(p.poly, true), poly: p.poly, cx: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), cy: Math.round((Math.min(...ys) + Math.max(...ys)) / 2), a: Math.round(p.a) };
});
const parkPaths = parks.map(p => pathOf(p.poly, true));

// ---- survey points along real roads
function along(lines, step) {
  const out = [];
  for (const l of lines) {
    let carry = 0;
    for (let i = 0; i < l.pts.length - 1; i++) {
      const [x0, y0] = l.pts[i], [x1, y1] = l.pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
      let s = carry;
      for (; s < L; s += step) { const x = Math.round(x0 + (x1 - x0) * s / L), y = Math.round(y0 + (y1 - y0) * s / L); if (x > 0 && y > 0 && x < W && y < H) out.push([x, y, l.name]); }
      carry = s - L;
    }
  }
  return out;
}
const car = along(roadLines.filter(l => l.cls === 'major'), 10);       // каждые 20 м
const pano = along(roadLines.filter(l => l.cls === 'minor' && l.name), 25); // ≈ каждые 50 м
const names = [...new Set([...car, ...pano].map(p => p[2]))];
const enc = arr => arr.map(p => [p[0], p[1], names.indexOf(p[2])]);

// ---- street labels: longest segment per major named road
const lab = {};
for (const l of roadLines) if ((l.cls === 'major' || l.cls === 'minor') && l.name) for (let i = 0; i < l.pts.length - 1; i++) {
  const [x0, y0] = l.pts[i], [x1, y1] = l.pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; if (mx < 40 || my < 20 || mx > W - 40 || my > H - 20) continue;
  if (!lab[l.name] || L > lab[l.name].L) { let a = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180; lab[l.name] = { L, x: Math.round(mx), y: Math.round(my), a: Math.round(a) }; }
}
const streetLabels = Object.entries(lab).filter(([, v]) => v.L > 40).sort((a, b) => b[1].L - a[1].L).slice(0, 16).map(([n, v]) => ({ n, x: v.x, y: v.y, a: v.a }));

// ---- per-cell context: nearest road distance + name, park, water
const CS = 40, cells = [];
const segs = roadLines.filter(l => l.cls !== 'service').flatMap(l => l.pts.slice(0, -1).map((p, i) => [p, l.pts[i + 1], l.name]));
const sd = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1); t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
const riverPts = []; for (const e of d.elements) { const t = e.tags || {}; if (t.waterway && e.geometry) for (const g of e.geometry) riverPts.push(P(g)); }
for (let r = 0; r * CS < H; r++) for (let c = 0; c * CS < W; c++) {
  const cx = c * CS + CS / 2, cy = r * CS + CS / 2;
  let best = 1e9, bn = '';
  for (const [a, b, n] of segs) { const dd = sd(cx, cy, a, b); if (dd < best || (n && !bn && dd < best + 15)) { if (dd < best) best = dd; if (n) bn = n; } }
  const pk = parkOf(cx, cy);
  const wet = riverPts.some(p => Math.hypot(p[0] - cx, p[1] - cy) < 14);
  cells.push([Math.round(best), bn ? names.indexOf(bn) >= 0 ? names.indexOf(bn) : (names.push(bn), names.length - 1) : -1, pk ? namedParks.findIndex(p => p.n === pk.n) : -1, wet ? 1 : 0]);
}

const out = {
  W, H, CS, scale: 2, bbox: [LAT1, LON0, LAT0, LON1],
  roads: Object.fromEntries(Object.entries(roads).map(([k, v]) => [k, v.join('')])),
  bld: bld.join(''), green: green.join(''), parksAll: parkPaths.join(''), water: water.join(''), rivers,
  parks: namedParks.map(({ poly, ...p }) => ({ ...p, poly: poly.flat() })),
  b3, g3: g3.concat(parks.map(p => simplify(p.poly, 4).flat())), r3,
  streetLabels, names, car: enc(car), pano: enc(pano), trees: T, cells
};
fs.writeFileSync(outFile, JSON.stringify(out));
console.log({ W, H, trees: T.length, nodes: nodes.length, rows: rows.length, woods: woods.length, parks: namedParks.map(p => p.n), car: car.length, pano: pano.length, labels: streetLabels.map(s => s.n), bytes: fs.statSync(outFile).size });
