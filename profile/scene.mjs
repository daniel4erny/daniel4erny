// The landscape from daniel.djt-group.com: the same ray-marched hills, moon and 8x8 Bayer dither,
// computed here on the CPU and written out as dots.
const fract = (x) => x - Math.floor(x), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); }, dot = (a, b) => a.reduce((s, c, i) => s + c * b[i], 0);
export function bayer(px, py) {
  const y = py & 7, x = (px & 7) ^ y; let v = 0;
  v |= (x & 1) << 5; v |= (y & 1) << 4; v |= ((x >> 1) & 1) << 3; v |= ((y >> 1) & 1) << 2; v |= ((x >> 2) & 1) << 1; v |= (y >> 2) & 1;
  return (v + .5) / 64;
}
function hash(x, y) { let a = fract(x * .1031), b = fract(y * .1031), c = fract(x * .1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); }
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g);
}
export function swell(x, z, t = 0) {
  x += .5 * Math.sin(z * .5 + t * .4);
  const a = 1 - Math.abs(Math.sin(x * .42 + z * .30 + t * .55));
  return 1.25 * a * a + .42 * Math.sin(z * .62 - x * .22 - t * .9) + .07 * Math.sin(x * 1.5 - z * 1.1 + t * 1.6) - .55;
}
const CRATERS = [[-.35, .42, .84, .30], [.30, .10, .95, .24], [-.55, -.20, .81, .22], [.05, -.50, .86, .34], [.45, .60, .66, .20], [-.05, .12, .99, .13], [-.20, .80, .56, .17], [-.75, .22, .62, .15], [.55, -.28, .79, .16]];
export function moon(x, y) {
  const s = [x, y, Math.sqrt(Math.max(1 - x * x - y * y, 0))], n = [...s]; let ground = 1;
  for (const c of CRATERS) {
    const m = norm(c.slice(0, 3)), away = s.map((v, i) => v - m[i]), l = Math.hypot(...away), d = l / c[3], slope = d < 1 ? -d * d * .95 : .55 * Math.exp(-(d - 1) * 9);
    away.forEach((v, i) => { n[i] += v / Math.max(l, 1e-3) * slope; }); if (d < .8) ground = .72;
  }
  return Math.max(dot(norm(n), norm([-.72, .42, .55])), 0) * ground * (1 - .38 * smooth(.42, .62, noise(x * 2.2 + 4, y * 2.2 + 4))) * 1.15 + .015;
}
// brightness of one pixel; uv is centred, height 1, y up
export function shade(u, v, { land, eye = [0, 2.15, 0], tilt = .13, light = [-.80, .38, .34], fade = .038, far = 34, haze = .16 }) {
  const rd = norm([u, v - tilt, 1]), L = norm(light); let t = .35, last = t, hit = false;
  for (let i = 0; i < 260 && t < far; i++) {
    const y = eye[1] + rd[1] * t; if (rd[1] > 0 && y > 4.5) break;
    const d = y - land(eye[0] + rd[0] * t, eye[2] + rd[2] * t);
    if (d < .003 * t) { hit = true; for (let k = 0; k < 6; k++) { const m = (last + t) / 2; if (eye[1] + rd[1] * m < land(eye[0] + rd[0] * m, eye[2] + rd[2] * m)) t = m; else last = m; } break; }
    last = t; t += Math.max(d * .35, .008 * t);
  }
  if (!hit) return { sky: true, s: haze * Math.exp(-Math.max(rd[1] + .02, 0) * 22) - .012 };
  const x = eye[0] + rd[0] * t, z = eye[2] + rd[2] * t, e = .012 + .006 * t, h = land(x, z), n = norm([h - land(x + e, z), e, h - land(x, z + e)]);
  const dif = Math.max(dot(n, L), 0), nd = dot(n, rd), rim = Math.pow(1 - Math.max(-nd, 0), 3), r = rd.map((c, i) => c - 2 * nd * n[i]), spec = Math.pow(Math.max(dot(r, L), 0), 18);
  return { sky: false, t, s: (smooth(.22, .92, dif) * 1.05 + rim * .16 + spec * .35) * Math.exp(-t * fade) * smooth(.3, 2.6, t) };
}
// lit pixels as path data, in four groups by threshold so the picture can develop like the dither itself
export function dots(cols, rows, f) {
  const out = ["", "", "", ""], at = [null, null, null, null];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const b = bayer(x, rows - 1 - y); if (f(x, y) < b) continue;
    const g = Math.min(3, Math.floor(b * 4)), p = at[g]; out[g] += p && p[1] === y ? `m${x - p[0] - 1} 0h1` : `M${x} ${y}.5h1`; at[g] = [x, y];
  }
  return out;
}
