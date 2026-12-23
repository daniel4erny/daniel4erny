// Draws every picture of the profile in a dark and a light version and writes README.md.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import opentype from "opentype.js";
import { shade, swell, moon, noise, dots } from "./scene.mjs";
const here = (p) => new URL(p, import.meta.url), json = async (p) => JSON.parse(await readFile(here(p)));
const cfg = await json("config.json"), data = await json("data.json"), W = 880, CELL = 2.75;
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
const rule = (y, t) => `<path stroke="${t.line}" d="M0 ${y}H${W}"/>`;
// dots coloured from cyan to violet across the page
function field(d, t, { y = 0, opacity = 1, cell = CELL, id = "g" } = {}) {
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W / cell}" y2="0"><stop stop-color="${t.a}"/><stop offset="1" stop-color="${t.b}"/></linearGradient></defs>
<g transform="translate(0 ${y}) scale(${cell})" stroke="url(#${id})" stroke-width=".74" stroke-dasharray=".74 .26" fill="none" opacity="${opacity}">${d.map((p, i) => p && `<path class="d d${i}" d="${p}"/>`).join("")}</g>`;
}
const MOTION = `<style>.d{animation:in 1.1s ease-out both}.d1{animation-delay:.35s}.d2{animation-delay:.7s}.d3{animation-delay:1.05s}@keyframes in{from{opacity:.2}}@media(prefers-reduced-motion:reduce){.d{animation:none}}</style>`;
const svg = (h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>\n`;

await mkdir(here("cards/"), { recursive: true });
const save = async (name, h, label, draw) => { for (const [k, t] of Object.entries(THEMES)) await writeFile(here(`cards/${name}-${k}.svg`), svg(h, label, draw(t))); };
const cols = Math.round(W / CELL), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- top: the landscape with the name
{
  const H = 460, T = +(process.env.T ?? 5), rows = Math.ceil(H / CELL), k = 1 / 180;
  const d = dots(cols, rows, (x, y) => {
    const u = (x - cols / 2) * k, v = (rows * .5 - y) * k - .03, r = shade(u, v, { land: (a, b) => swell(a, b, T) });
    const mx = (u + .60) / .115, my = (v - .275) / .115; let s = r.sky && mx * mx + my * my < 1 ? moon(mx, my) : r.s;
    const px = x * CELL - W / 2, py = y * CELL; // quieter behind the words
    s *= 1 - .78 * smooth(1.25, .75, Math.hypot(px / 300, (py - 288) / 62)) * (1 - smooth(300, 330, Math.abs(px)));
    return s * smooth(0, 30, H - py) * smooth(0, 70, Math.min(x, cols - 1 - x) * CELL);
  });
  const size = 660 / width(F.title, cfg.name, 1);
  await save("header", H, `${cfg.name}. ${cfg.intro.join(" ")}`, (t) => MOTION + field(d, t, { opacity: .62 }) + text(F.title, cfg.name, W / 2, 218, size, t.ink, .5) + cfg.intro.map((s, i) => text(F.text, s, W / 2, 268 + i * 28, 19, t.ink, .5)).join(""));
}
// ---- headings
const heading = (name, s) => save(name, 92, s, (t) => text(F.head, s, 0, 66, 38, t.ink));
await heading("projects", "Projects"); await heading("results", "Competition results"); await heading("tools-title", "Tools I use");
// ---- one row per project, every row is a link
for (const [i, p] of cfg.projects.entries()) await save(`project-${i + 1}`, 88, `${p.name}, ${p.kicker}`, (t) => {
  const w = width(F.medium, p.label, 17);
  return rule(.5, t) + text(F.head, p.name, 0, 38, 23, t.ink) + text(F.text, p.kicker, width(F.head, p.name, 23) + 16, 38, 17, t.soft) + text(F.text, p.tech, 0, 66, 16, t.mute)
    + text(F.medium, p.label, W, 38, 17, t.ink, 1) + `<path stroke="${t.mute}" d="M${W - w} 43.5H${W}"/>` + (i === cfg.projects.length - 1 ? rule(87.5, t) : "");
});
// ---- results
await save("results-list", cfg.results.length * 62 + 1, cfg.results.map((r) => `${r.name} ${r.year}: ${r.place} ${r.note}`).join("; "), (t) => cfg.results.map((r, i) => {
  const y = i * 62; return rule(y + .5, t) + text(F.text, r.year, 0, y + 39, 17, t.mute) + text(F.head, r.name, 76, y + 39, 21, t.ink) + text(F.text, r.note, W - 104, y + 39, 17, t.soft, 1) + text(F.head, r.place, W, y + 39, 24, t.a, 1);
}).join("") + rule(cfg.results.length * 62 + .5, t));
// ---- the past year as a mountain range: weeks from left to right, height is the number of contributions that day
if (data.days.length) {
  const H = 250, rows = Math.ceil((H - 34) / CELL), days = data.days.slice(-371), total = data.days.reduce((a, d) => a + d[1], 0), top = Math.max(4, ...days.map((d) => d[1]));
  const first = new Date(days[0][0] + "T00:00Z").getUTCDay(), span = Math.ceil((days.length + first) / 7), px = (w) => (w / (span - 1) - .5) * 15.4;
  const peaks = days.map(([, n], i) => ({ n, w: px(Math.floor((i + first) / 7)), z: 8.4 + ((i + first) % 7) * .28 })).filter((p) => p.n);
  const land = (x, z) => {
    let h = .13 * noise(x * .8 + 3, z * .8) + .05 * noise(x * 2.4, z * 2.4) - .1;
    for (const p of peaks) { const a = Math.abs(x - p.w), b = Math.abs(z - p.z); if (a < 1.6 && b < 1.6) { const r = Math.hypot(a, b) * (1 + .25 * (noise(x * 3 + p.w, z * 3) - .5)); h = Math.max(h, (.35 + 2.15 * Math.sqrt(p.n / top)) * Math.exp(-r * r * 3.4) + h * .6); } }
    return h;
  };
  const d = dots(cols, rows, (x, y) => { const s = shade((x - cols / 2) / cols * 1.86, (rows * .60 - y) / cols * 1.86, { land, eye: [0, 1.75, 0], tilt: .09, light: [-.62, .52, -.42], fade: .010, far: 24, haze: 0 }); return (s.s * .95 + (s.sky ? 0 : .05)) * smooth(0, 16, (rows - y) * CELL) * smooth(0, 60, Math.min(x, cols - 1 - x) * CELL); });
  const months = []; let was = -1; days.forEach(([s], i) => { const m = +s.slice(5, 7) - 1, w = Math.floor((i + first) / 7); if (m !== was && w < span - 2 && i > 6) months.push([w, "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m]]); was = m; });
  const X = (w) => W / 2 + px(w) / 9.2 / 1.86 * W, label = `${total} contributions in the past year`;
  await heading("year", "My year on GitHub");
  await save("year-range", H, label, (t) => MOTION + field(d, t, { opacity: .9 }) + months.map(([w, s]) => text(F.text, s, X(w), H - 10, 14, t.mute)).join("") + text(F.medium, label, W, 18, 17, t.soft, 1));
}
// ---- tools, and how much of what is in the public repositories
{
  const top = data.languages.slice(0, 5), sum = data.languages.reduce((a, l) => a + l[1], 0), y0 = 142, H = 214, cell = 4;
  let x = 0; const parts = top.map(([n, v], i) => { const p = { n, x, w: v / sum * W, k: [.95, .62, .42, .28, .17][i] }; x += p.w; return p; });
  if (W - x > 4) parts.push({ n: "Other", x, w: W - x, k: .08 });
  const d = dots(W / cell, 8, (c) => { const p = parts.find((q) => c * cell < q.x + q.w) || parts.at(-1); return c * cell > p.x + p.w - cell * 1.5 ? 0 : p.k; });
  await save("tools", H, `Tools: ${cfg.tools.join(", ")}. Languages in my public repositories: ${top.map(([n, v]) => `${n} ${Math.round(v / sum * 100)}%`).join(", ")}`, (t) =>
    cfg.tools.map((s, i) => { const c = i % 3, r = Math.floor(i / 3), w = (W - 48) / 3, a = c * (w + 24); return `<path stroke="${t.line}" d="M${a} ${r * 56 + .5}h${w}"/>` + text(F.head, s, a, r * 56 + 35, 20, t.ink); }).join("")
    + field(d, t, { y: y0, cell }) + parts.filter((p) => p.w > 62).map((p) => text(F.medium, p.n, p.x, y0 + 54, 15, t.ink) + (p.n === "Other" || p.w < 105 ? "" : text(F.text, `${Math.round(p.w / W * 100)}%`, p.x + width(F.medium, p.n, 15) + 7, y0 + 54, 15, t.mute))).join(""));
}
// ---- contact
await save("contact", 124, "Contact. Open to internships and freelance work.", (t) => text(F.head, "Contact", 0, 66, 38, t.ink) + text(F.text, "Open to internships and freelance work.", 0, 104, 19, t.soft));
for (const [i, c] of cfg.contact.entries()) await save(`link-${i + 1}`, 60, c.label, (t) => rule(.5, t) + text(F.medium, c.label, 0, 37, 20, t.ink) + (i === cfg.contact.length - 1 ? rule(59.5, t) : ""));

// ---- README
const pic = (n, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img src="profile/cards/${n}-light.svg" width="100%" align="top" alt="${esc(alt)}"></picture>`;
const link = (url, p) => `<a href="${url}">${p}</a>`, year = data.days.length ? [pic("year", "My year on GitHub"), pic("year-range", "Contributions in the past year drawn as mountains")] : [];
await writeFile(here("../README.md"), ["<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->",
  link(cfg.site, pic("header", `${cfg.name}. ${cfg.intro.join(" ")}`)), pic("projects", "Projects"), ...cfg.projects.map((p, i) => link(p.url, pic(`project-${i + 1}`, `${p.name}: ${p.kicker}. ${p.tech}`))),
  pic("results", "Competition results"), pic("results-list", cfg.results.map((r) => `${r.name} ${r.year}: ${r.place}, ${r.note}`).join("; ")), ...year,
  pic("tools-title", "Tools I use"), pic("tools", cfg.tools.join(", ")), pic("contact", "Contact. Open to internships and freelance work."), ...cfg.contact.map((c, i) => link(c.url, pic(`link-${i + 1}`, c.label)))].join("\n") + "\n");
