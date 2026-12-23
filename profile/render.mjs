// Draws every picture of the profile in a dark and a light version and writes README.md.
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import opentype from "opentype.js";
import { shade, swell, moon, dots } from "./scene.mjs";
const here = (p) => new URL(p, import.meta.url), json = async (p) => JSON.parse(await readFile(here(p)));
const cfg = await json("config.json"), data = await json("data.json"), W = 880, CELL = 2.75, LINK = W / cfg.contact.length;
const font = async (n) => { const b = await readFile(here(`fonts/archivo-${n}.ttf`)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const F = { title: await font("expanded-700"), head: await font("expanded-600"), text: await font("400"), medium: await font("500") };
// colours of the site; the light set is for people with GitHub in light mode
const THEMES = {
  dark: { a: "#22d3ee", b: "#a78bfa", ink: "#eef2f7", soft: "#aab4c3", mute: "#7d889a", line: "#ffffff24" },
  light: { a: "#0891a8", b: "#7c5ce0", ink: "#0f1720", soft: "#465263", mute: "#667085", line: "#0f172026" },
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const width = (f, s, size) => f.getAdvanceWidth(s, size);
function text(f, s, x, y, size, fill, align = 0) { // letters become outlines, no font has to load
  return `<path fill="${fill}" d="${f.getPath(s, x - width(f, s, size) * align, y, size).toPathData(1)}"/>`;
}
// dots coloured from cyan to violet across the page
function field(d, t, { y = 0, opacity = 1, cell = CELL, id = "g" } = {}) {
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W / cell}" y2="0"><stop stop-color="${t.a}"/><stop offset="1" stop-color="${t.b}"/></linearGradient></defs>
<g transform="translate(0 ${y}) scale(${cell})" stroke="url(#${id})" stroke-width=".74" stroke-dasharray=".74 .26" fill="none" opacity="${opacity}">${d.map((p, i) => p && `<path class="d d${i}" d="${p}"/>`).join("")}</g>`;
}
const MOTION = `<style>.d{animation:in 1.1s ease-out both}.d1{animation-delay:.35s}.d2{animation-delay:.7s}.d3{animation-delay:1.05s}@keyframes in{from{opacity:.2}}@media(prefers-reduced-motion:reduce){.d{animation:none}}</style>`;
const svg = (h, label, body, w = W) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>\n`;

await rm(here("cards/"), { recursive: true, force: true }); await mkdir(here("cards/"), { recursive: true });
const save = async (name, h, label, draw, w) => { for (const [k, t] of Object.entries(THEMES)) await writeFile(here(`cards/${name}-${k}.svg`), svg(h, label, draw(t), w)); };
const cols = Math.round(W / CELL), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- top: the landscape with the name
{
  const H = 400, T = +(process.env.T ?? 5), rows = Math.ceil(H / CELL), k = 1 / 180;
  const d = dots(cols, rows, (x, y) => {
    const u = (x - cols / 2) * k, v = (rows * .5 - y) * k - .03, r = shade(u, v, { land: (a, b) => swell(a, b, T) });
    const mx = (u + .60) / .115, my = (v - .275) / .115; let s = r.sky && mx * mx + my * my < 1 ? moon(mx, my) : r.s;
    const py = y * CELL;
    return s * smooth(0, 30, H - py) * smooth(0, 70, Math.min(x, cols - 1 - x) * CELL);
  });
  const size = 660 / width(F.title, cfg.name, 1);
  await save("header", H, cfg.name, (t) => MOTION + field(d, t, { opacity: .62 }) + text(F.title, cfg.name, W / 2, 218, size, t.ink, .5));
}
// ---- headings
const heading = (name, s) => save(name, 92, s, (t) => text(F.head, s, 0, 66, 38, t.ink));
// ---- the past year: one column of dots per month with the number of contributions above it
if (data.days.length) {
  const H = 290, base = 252, rows = Math.ceil(base / CELL), months = [];
  for (const [day, n] of data.days) { const k = day.slice(0, 7), last = months.at(-1); if (last?.k === k) last.n += n; else months.push({ k, n }); }
  const total = months.reduce((a, m) => a + m.n, 0), top = Math.max(1, ...months.map((m) => m.n)), pitch = cols / months.length, wide = Math.round(pitch * .58), deep = 5;
  for (const [i, m] of months.entries()) { m.x = Math.round(i * pitch + (pitch - wide - deep) / 2); m.h = m.n ? Math.max(3, Math.round(m.n / top * 62)) : 0; m.mid = (m.x + (wide + deep) / 2) * CELL; }
  const d = dots(cols, rows, (x, y) => {
    const up = rows - 1 - y, m = months[Math.min(months.length - 1, Math.floor(x / pitch))], a = x - m.x;
    if (a >= 0 && a < wide && up < m.h) return .42 + .3 * up / Math.max(m.h, 24); // front
    const s = up - m.h; if (s >= 0 && s < deep && a >= s && a < wide + s) return m.n ? 1 : .2; // top
    const e = a - wide; return e >= 0 && e < deep && up >= e && up < m.h + e ? .16 : 0; // side
  });
  const label = `${total} contributions in the past year`;
  await heading("year", "My year on GitHub");
  await save("year-range", H, `${label}. ${months.map((m) => `${m.k}: ${m.n}`).join(", ")}`, (t) => MOTION + field(d, t) + text(F.text, label, 0, 16, 18, t.soft) + months.map((m) => {
    const name = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m.k.slice(5) - 1];
    return text(F.head, String(m.n), m.mid, base - (m.h + deep) * CELL - 9, 20, m.n ? t.ink : t.mute, .5) + text(F.text, name, m.mid, base + 26, 17, t.soft, .5);
  }).join(""));
}
await heading("tools-title", "Tools I use");
// ---- how much of what is in the public repositories
{
  const top = data.languages.slice(0, 5), sum = data.languages.reduce((a, l) => a + l[1], 0), y0 = 8, H = 84, cell = 4;
  let x = 0; const parts = top.map(([n, v], i) => { const p = { n, x, w: v / sum * W, k: [.95, .62, .42, .28, .17][i] }; x += p.w; return p; });
  if (W - x > 4) parts.push({ n: "Other", x, w: W - x, k: .08 });
  const d = dots(W / cell, 8, (c) => { const p = parts.find((q) => c * cell < q.x + q.w) || parts.at(-1); return c * cell > p.x + p.w - cell * 1.5 ? 0 : p.k; });
  await save("tools", H, `Languages in my public repositories: ${top.map(([n, v]) => `${n} ${Math.round(v / sum * 100)}%`).join(", ")}`, (t) =>
    field(d, t, { y: y0, cell }) + parts.filter((p) => p.w > 62).map((p) => text(F.medium, p.n, p.x, y0 + 54, 15, t.ink) + (p.n === "Other" || p.w < 105 ? "" : text(F.text, `${Math.round(p.w / W * 100)}%`, p.x + width(F.medium, p.n, 15) + 7, y0 + 54, 15, t.mute))).join(""));
}
// ---- links
for (const [i, c] of cfg.contact.entries()) await save(`link-${i + 1}`, 64, c.label, (t) => text(F.medium, c.label, LINK / 2, 40, 20, t.ink, .5), LINK);

// ---- README
const pic = (n, alt, w = "100%") => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img src="profile/cards/${n}-light.svg" width="${w}" align="top" alt="${esc(alt)}"></picture>`;
const link = (url, p) => `<a href="${url}">${p}</a>`, year = data.days.length ? [pic("year", "My year on GitHub"), pic("year-range", "Contributions in the past year by month")] : [];
await writeFile(here("../README.md"), ["<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->",
  link(cfg.site, pic("header", cfg.name)), cfg.contact.map((c, i) => link(c.url, pic(`link-${i + 1}`, c.label, `${Math.floor(100 / cfg.contact.length)}%`))).join(""), ...year, pic("tools-title", "Tools I use"), pic("tools", `Languages: ${data.languages.slice(0, 5).map((l) => l[0]).join(", ")}`)].join("\n") + "\n");
