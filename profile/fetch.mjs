// Contributions and languages from GitHub into data.json. If something fails, the old numbers stay.
import { readFile, writeFile } from "node:fs/promises";
const { username } = JSON.parse(await readFile(new URL("config.json", import.meta.url)));
const file = new URL("data.json", import.meta.url), token = process.env.GITHUB_TOKEN;
const headers = { "user-agent": "profile-cards", ...(token && { authorization: `bearer ${token}` }) };
const get = async (url, init) => { const r = await fetch(url, { headers, ...init }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; };

async function days() {
  if (token) {
    const query = `{user(login:"${username}"){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
    const r = await (await get("https://api.github.com/graphql", { method: "POST", body: JSON.stringify({ query }) })).json();
    return r.data.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => [d.date, d.contributionCount]));
  }
  const html = await (await get(`https://github.com/users/${username}/contributions`)).text(), n = {};
  for (const [, id, c] of html.matchAll(/for="(contribution-day-component-[\d-]+)"[^>]*>(\d+) contribution/g)) n[id] = +c;
  return [...html.matchAll(/data-date="([\d-]+)" id="(contribution-day-component-[\d-]+)"/g)].map(([, d, id]) => [d, n[id] || 0]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
async function languages() {
  const repos = await (await get(`https://api.github.com/users/${username}/repos?per_page=100`)).json(), sum = {};
  for (const r of repos) if (!r.fork && r.name !== username) for (const [k, v] of Object.entries(await (await get(r.languages_url)).json())) sum[k] = (sum[k] || 0) + v;
  return Object.entries(sum).sort((a, b) => b[1] - a[1]);
}
let old = {}; try { old = JSON.parse(await readFile(file)); } catch {}
const safe = async (f, was) => { try { const v = await f(); if (!v.length) throw new Error("empty"); return v; } catch (e) { console.error("kept old data:", e.message); return was; } };
const data = { days: await safe(days, old.days || []), languages: await safe(languages, old.languages || []) };
await writeFile(file, JSON.stringify(data) + "\n");
console.log(data.days.length, "days,", data.days.reduce((a, d) => a + d[1], 0), "contributions,", data.languages.map((l) => l[0]).join(" "));
