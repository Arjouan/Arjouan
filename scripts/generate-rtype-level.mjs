// Turns the past year of GitHub contributions into a small R-Type level.
// Every active day is an enemy (tougher on busier days) and the two busiest days are the bosses.
// scripts/data/story.json makes the year mine: what each busy day was for, where I lived and what I was doing.
// Writes assets/level/rtype-{en,fr}{-mobile}{-still}.svg. The flight-log workflow can run it daily.
// Reads the public contributions page, so the level matches what visitors see; if that page changes,
// it falls back to the GraphQL API (GH_STATS_TOKEN or GITHUB_TOKEN). All sprites are original.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const USERNAME = "Arjouan";
const COPY = {
  en: { months: "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC", title: "MY YEAR ON GITHUB", boss: (n, d, name = "BOSS") => `${name}: ${n} ON ${d}`, clear: "LEVEL CLEAR", total: (n) => `${n} CONTRIBUTIONS`,
    label: (n) => `Pixel-art space shooter drawn from ${n} GitHub contributions. Each enemy is a day of work, and the two busiest days are the bosses. The background goes from Marseille to Montréal.` },
  fr: { months: "JANV FÉVR MARS AVR MAI JUIN JUIL AOÛT SEPT OCT NOV DÉC", title: "MON ANNÉE SUR GITHUB", boss: (n, d, name = "BOSS") => `${name} : ${n} LE ${d}`, clear: "NIVEAU TERMINÉ", total: (n) => `${n} CONTRIBUTIONS`,
    label: (n) => `Jeu de tir spatial en pixel art, dessiné à partir de ${n} contributions GitHub. Chaque ennemi est un jour de travail, et les deux jours les plus chargés sont les boss. Le décor va de Marseille à Montréal.` },
};

/* ---------- Data ---------- */
async function fromPublicPage() {
  const res = await fetch(`https://github.com/users/${USERNAME}/contributions`);
  if (!res.ok) throw new Error(`contributions page: ${res.status}`);
  const html = await res.text(), counts = {}, days = [];
  for (const [, id, n] of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>\s*(\d+|No) contribution/g)) counts[id] = n === "No" ? 0 : +n;
  for (const [cell] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const at = (name) => cell.match(new RegExp(`${name}="([^"]+)"`))?.[1];
    if (!(at("id") in counts)) throw new Error("contributions page: unexpected format");
    days.push({ date: at("data-date"), level: +at("data-level"), count: counts[at("id")] });
  }
  if (days.length < 300) throw new Error("contributions page: too few days");
  return days;
}
async function fromApi() {
  const token = process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GH_STATS_TOKEN or GITHUB_TOKEN is required for the fallback");
  const query = `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } } } } }`;
  const res = await fetch("https://api.github.com/graphql", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ query, variables: { login: USERNAME } }) });
  if (!res.ok) throw new Error(`GraphQL failed: ${res.status}`);
  const levels = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
  return (await res.json()).data.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: levels.indexOf(d.contributionLevel) }));
}

/* ---------- Pixel art ---------- */
const COLORS = { w: "#e9edf5", c: "#5fe1ff", g: "#7d8799", G: "#4a5266", r: "#e5383b", R: "#8f1d2c", o: "#ff9f1c", y: "#fff27a", p: "#a06bff", P: "#5a35a8", a: "#ffb224", A: "#b06a12", t: "#38c7a0", T: "#1b6f62", k: "#17130c", 1: "#111631", 2: "#1f2750", 3: "#4a568c", 4: "#8a6a2c" };
const STORY = JSON.parse(await readFile(new URL("./data/story.json", import.meta.url), "utf8"));
const mirror = (rows) => [...rows, ...rows.slice(0, -1).reverse()];
const ART = {
  ship: ["....ww..........", "...wwww.........", "rr.wwwwwwcc.....", "orrwwwwwwwccww..", "orrgwwwwwwwwwwww", "rr.gggggggww....", "...ggg..........", "....g..........."],
  e1: mirror(["..TT...", ".TttT..", "TtyttTT", "TttttTo"]),
  e2: mirror(["..r....rr", ".rrr..rr.", "rrrrrrr..", "ryrrrrroo", "rrrrrrrro"]),
  e3: mirror(["...PP...PP.", "..PppPPPpP.", ".PppppppP..", "PpyyppppPoo", "PpyypppppPo"]),
  e4: mirror(["....AAA...AA.", "..AAaaaA.AaA.", ".AaaaaaaAaaA.", "AakkaaaaaaA..", "AakyyaaaaaAoo", "AakyyaaaaaaAo"]),
};
// Bosses are drawn from simple shapes, then shaded pixel by pixel.
function bossArt(kind) {
  const rows = [];
  for (let j = -11; j <= 11; j++) {
    let row = "";
    for (let i = 0; i < 30; i++) {
      const y = Math.abs(j), x = i - 15;
      let c = ".";
      if (kind === 1) { // a round fortress with an eye and claws
        const d = Math.hypot(x - 2, y * 1.1), claw = Math.abs(Math.hypot(x + 3, y - 1) - 11) < 1.4 && x < 0 && y > 4;
        if (d < 10.5) c = d > 9 ? "P" : (x + y * 2) % 5 === 0 ? "P" : "p";
        if (claw) c = "g";
        if (claw && x < -8) c = "w";
        const eye = Math.hypot(x + 3, y); if (eye < 5) c = eye > 3.8 ? "k" : eye > 2 ? "r" : "y";
        if (x > 9 && x < 14 && (y === 3 || y === 4 || y === 0)) c = "o";
      } else { // a long armoured cruiser with an open core
        const half = x < -4 ? 3 + (x + 15) * 0.45 : x < 8 ? 8 : 8 - (x - 8) * 0.9;
        if (y < half) c = y > half - 1.6 ? "A" : (i % 6 === 0 ? "A" : "a");
        if (y >= 8 && y < 10 && x > -3 && x < 9) c = "g";
        if (y === 10 && x > -7 && x < 5) c = "w";
        if (y < 3 && x > -10 && x < 1) c = y === 2 ? "k" : x > -4 ? "y" : "r";
        if (x > 11 && y < 4 && y !== 2) c = "o";
      }
      row += c;
    }
    rows.push(row);
  }
  return rows;
}
function pixels(rows, s) { // horizontal runs, one path per colour
  const by = {};
  rows.forEach((row, y) => { for (let x = 0; x < row.length;) { const c = row[x]; let n = 1; while (row[x + n] === c) n++; if (c !== ".") (by[c] ??= []).push(`M${x * s} ${y * s}h${n * s}v${s}h-${n * s}z`); x += n; } });
  return Object.entries(by).map(([c, d]) => `<path fill="${COLORS[c]}" d="${d.join("")}"/>`).join("");
}

/* ---------- Pixel font: five columns per letter, lowest bit on top ---------- */
const FONT = Object.fromEntries("A7E1111117E B7F49494936 C3E41414122 D7F4141221C E7F49494941 F7F09090901 G3E41415132 H7F0808087F I00417F4100 J2040413F01 K7F08142241 L7F40404040 M7F020C027F N7F0408107F O3E4141413E P7F09090906 Q3E4151215E R7F09192946 S4649494931 T01017F0101 U3F4040403F V1F2040201F W3F4038403F X6314081463 Y0708700807 Z6151494543 03E5149453E 100427F4000 24261514946 32141454B31 41814127F10 52745454539 63C4A494930 70171090503 83649494936 9064949291E :0036360000"
  .split(" ").map((s) => [s[0], s.slice(1).match(/../g).map((h) => parseInt(h, 16))]));
function write(text, x, y, s, { anchor = "start", fill = "#f5efe4" } = {}) {
  const wide = text.length * 6 * s - s; let d = "", at = x - (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
  const dot = (i, j) => { d += `M${+(at + i * s).toFixed(1)} ${y + j * s}h${s}v${s}h-${s}z`; };
  for (const ch of text) {
    const base = ch.normalize("NFD")[0], accent = ch.normalize("NFD")[1];
    if (ch === "'") { dot(2, 0); dot(2, 1); }
    (FONT[base] ?? []).forEach((bits, i) => { for (let j = 0; j < 7; j++) if (bits >> j & 1) dot(i, j); });
    if (accent === "\u0301") { dot(2, -2); dot(3, -3); }
    if (accent === "\u0300") { dot(2, -2); dot(1, -3); }
    if (accent === "\u0302") { dot(1, -2); dot(2, -3); dot(3, -2); }
    at += 6 * s;
  }
  return `<path fill="${fill}" d="${d}"/>`;
}

/* ---------- Drawing ---------- */
const r1 = (n) => +n.toFixed(1), CELL = 32;
let seed; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

async function build(days, lang, mobile, still) {
  seed = 11;
  const t = COPY[lang], months = t.months.split(" "), W = mobile ? 366 : 856, top = 46, H = top + 7 * CELL + 34;
  const shipX = mobile ? 14 : 60, nose = shipX + 40, hitX = mobile ? 200 : 560, row = (r) => top + r * CELL + CELL / 2;
  const total = days.reduce((n, d) => n + d.count, 0);
  const bosses = days.filter((d) => d.count).sort((a, b) => b.count - a.count || (a.date < b.date ? 1 : -1)).slice(0, 2).sort((a, b) => a.date < b.date ? -1 : 1);
  const shift = new Date(days[0].date).getUTCDay(), weeks = [];
  days.forEach((d, i) => { const w = Math.floor((i + shift) / 7); (weeks[w] ??= []).push({ ...d, row: (i + shift) % 7, w }); });
  const foes = weeks.map((w) => w.filter((d) => d.count && !bosses.some((b) => b.date === d.date)));
  const bossId = (b, i) => STORY.bosses[b.date]?.[1] ?? `boss${i + 1}`;
  const niceDate = (iso) => `${+iso.slice(8)} ${months[+iso.slice(5, 7) - 1]}`;

  const weekOf = (iso) => { const i = days.findIndex((d) => d.date >= iso); return iso < days[0].date || i < 0 ? -1 : Math.floor((i + shift) / 7); };
  const captions = STORY.captions.map(([date, en, fr]) => ({ w: weekOf(date), text: lang === "fr" ? fr : en })).filter((c) => c.w > 0);

  /* Timeline: rush through quiet weeks, slow down for busy ones. */
  const hit = []; let clock = 1, said = 0;
  foes.forEach((f, w) => { clock += f.length ? 0.5 + 0.06 * f.length : foes[w - 1]?.length ? 0.35 : 0.13; if (captions.some((c) => c.w === w)) { clock = Math.max(clock, said + 2.2); said = clock; } hit[w] = clock; });
  const last = weeks.length - 1, wavesEnd = clock + 0.8, BOSS = 5.4;
  const bossAt = bosses.map((_, i) => wavesEnd + i * BOSS), clearAt = wavesEnd + bosses.length * BOSS, T = clearAt + 3.4;
  const k = (s) => +(Math.min(Math.max(s / T, 0), 1)).toFixed(5);
  const loop = `dur="${r1(T)}s" repeatCount="indefinite"`;
  const show = (from, to) => `<animate attributeName="opacity" ${loop} calcMode="discrete" values="${from <= 0 ? "1;0" : "0;1;0"}" keyTimes="${from <= 0 ? "0" : `0;${k(from)}`};${k(to)}"/>`;
  const track = (attr, points, tag = "animate", extra = "") => {
    const p = points.filter((q, i) => !i || k(q[0]) > k(points[i - 1][0]));
    if (p[0][0] > 0) p.unshift([0, p[0][1]]); if (k(p.at(-1)[0]) < 1) p.push([T, p.at(-1)[1]]);
    return `<${tag} attributeName="${attr}" ${extra} ${loop} values="${p.map((q) => q[1]).join(";")}" keyTimes="${p.map((q) => k(q[0])).join(";")}"/>`;
  };
  const slide = (points) => track("transform", points.map(([s, x, y = 0]) => [s, `${r1(x)} ${r1(y)}`]), "animateTransform", 'type="translate"');

  /* World scroll: column w reaches hitX exactly at hit[w]. The first weeks are already on screen at the start. */
  const scroll = [[0, hitX + 1.5 * CELL], ...hit.map((s, w) => [s, hitX - w * CELL]), [hit[last] + 1.8, -(last + 2) * CELL]];
  const worldX = (s) => { for (let i = 1; i < scroll.length; i++) if (s <= scroll[i][0]) { const [a, x] = scroll[i - 1], [b, z] = scroll[i]; return x + (z - x) * (s - a) / (b - a); } return scroll.at(-1)[1]; };

  const boom = (x, y, s, size = 1) => [0, 1, 2].map((f) => `<use href="#b${f}" transform="translate(${r1(x)} ${r1(y)}) scale(${size})" opacity="0">${show(s + f * 0.1, s + f * 0.1 + 0.1)}</use>`).join("");
  const world = [], shots = [], path = [[0, row(3)]]; let y = row(3), before = 0;

  foes.forEach((group, w) => {
    if (!group.length) return;
    const fire = hit[w] - 0.3, reach = Math.max(0, fire - before) * 150, aim = [...group].sort((a, b) => Math.abs(row(a.row) - y) - Math.abs(row(b.row) - y));
    const want = row(aim[0].row), moved = Math.max(-reach, Math.min(reach, want - y));
    path.push([Math.max(before, fire - Math.max(0.12, Math.abs(moved) / 150)), y]); y += moved; path.push([fire, y], [fire + 0.05, y]); before = fire + 0.05;
    aim.forEach((d, j) => {
      const laser = j === 0 && Math.abs(want - y) < 3, dies = hit[w] + (laser ? 0 : 0.06 + j * 0.09), x = w * CELL + CELL / 2, ex = worldX(dies) + x, ey = row(d.row);
      world.push(`<use href="#e${d.level}" x="${x}" y="${ey}">${show(0, dies)}</use>${boom(x, ey, dies, 0.7 + d.level * 0.18)}`);
      if (laser) shots.push(`<path stroke="#5fe1ff" stroke-width="3" d="M-26 ${r1(y)}h26" opacity="0">${show(fire, dies)}${slide([[fire, nose + 20], [dies, ex - 8]])}</path>`);
      else {
        const go = fire + j * 0.04, bend = ey + (ey >= y ? 34 : -34);
        shots.push(`<use href="#rocket" opacity="0">${show(go, dies)}<animateMotion ${loop} rotate="auto" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;${k(go)};${k(dies)};1" path="M${nose - 14} ${r1(y)}Q${r1((nose + ex) / 2)} ${r1(bend)} ${r1(ex)} ${r1(ey)}"/></use>`);
      }
    });
  });

  /* Bosses */
  const mid = row(3), px = mobile ? 5 : 6.5, up = 11.5 * px, bx = W - (mobile ? 158 : 235), arena = [];
  bosses.forEach((b, i) => {
    const s = bossAt[i], dies = s + 4.3, weave = [mid, mid - 46, mid + 40, mid - 30, mid + 20, mid];
    weave.forEach((v, n) => path.push([s + 0.5 + n * 0.72, v]));
    const at = (q) => { const n = Math.max(0, Math.min(4.999, (q - s - 0.5) / 0.72)), f = Math.floor(n); return weave[f] + (weave[f + 1] - weave[f]) * (n - f); };
    arena.push(`<g opacity="0">${show(s, dies)}<g>${slide([[s, W + 20, mid - up], [s + 1, bx, mid - up], [s + 1.8, bx, mid - up - 13], [s + 2.8, bx, mid - up + 15], [s + 3.6, bx, mid - up - 5], [dies, bx, mid - up]])}<use href="#${bossId(b, i)}"/></g></g>`);
    for (let n = 0; n < 8; n++) { const f = s + 1 + n * 0.38, y0 = at(f); shots.push(`<path stroke="#5fe1ff" stroke-width="3" d="M-26 ${r1(y0)}h26" opacity="0">${show(f, f + 0.26)}${slide([[f, nose + 20], [f + 0.26, bx + 7 * px]])}</path>`); arena.push(boom(bx + 7 * px, y0, f + 0.26, 0.6)); }
    for (let n = 0; n < 4; n++) { const f = s + 1.1 + n * 0.7, hitY = at(f + 0.85), to = hitY + (n % 2 ? 62 : -62); arena.push(`<g opacity="0">${show(f, f + 1.1)}<g>${slide([[f, bx, mid], [f + 1.1, -20, to]])}<path fill="#ff9f1c" d="M-6-3h3v-3h6v3h3v6h-3v3h-6v-3h-3z"/><path fill="#fff27a" d="M-3-3h6v6h-6z"/></g></g>`); }
    [[20, 20], [90, 80], [60, 10], [110, 40], [30, 90], [70, 55]].forEach(([dx, dy], n) => arena.push(boom(bx + dx * px / 5, mid - up + dy * px / 5, dies - 0.4 + n * 0.13, n === 5 ? 3 : 1.6)));
    const bar = mobile ? 100 : 180;
    arena.push(`<g opacity="0">${show(s, dies + 0.5)}${write(t.boss(b.count, niceDate(b.date), STORY.bosses[b.date]?.[0]).replace(" :", mobile ? ":" : " :"), W - 14, 14, 2, { anchor: "end", fill: "#ffb224" })}<path fill="#3a2a12" d="M${W - 14 - bar} 36h${bar}v5h-${bar}z"/><rect x="${W - 14 - bar}" y="36" height="5" width="${bar}" fill="#e5383b">${track("width", [[s + 1, bar], [dies, 0]])}</rect></g>`);
  });

  /* Finish: the ship leaves on the right and comes back in on the left. */
  path.push([clearAt, mid]);
  const ship = path.map(([s, v]) => [s, 0, v - 10]); const low = row(6) - 26; ship.push([clearAt + 0.6, 0, low], [clearAt + 1.2, 0, low], [clearAt + 2.3, W, low], [T - 0.7, W + 60, low], [T - 0.69, -120, mid - 10], [T, 0, mid - 10]);

  /* HUD */
  const hud = [], steps = []; let sum = 0;
  foes.forEach((f, w) => { if (f.length) { steps.push([hit[w], sum += f.reduce((n, d) => n + d.count, 0)]); } });
  bosses.forEach((b, i) => steps.push([bossAt[i] + 4.3, sum += b.count])); steps.unshift([0, 0]);
  steps.forEach(([s, n], i) => hud.push(`<g opacity="0">${show(s, steps[i + 1]?.[0] ?? T + 1)}${write(String(n).padStart(4, "0"), 14, 14, 2, { fill: "#5fe1ff" })}</g>`));
  [{ from: 0, text: t.title }, ...captions.map((c) => ({ from: hit[c.w] - 0.3, text: c.text, fill: "#ffb224" }))].forEach((c, i, all) => hud.push(`<g opacity="${i ? 0 : 1}">${show(c.from, all[i + 1]?.from ?? wavesEnd)}${write(c.text, W - 14, 14, 2, { anchor: "end", fill: c.fill })}</g>`));
  const big = mobile ? 4 : 7, end = (o) => write(t.clear, W / 2, H / 2 - 46, t.clear.length * 6 * big > W - 20 ? big - 1 : big, { anchor: "middle", ...o });
  hud.push(`<g opacity="0">${show(clearAt + 0.3, T - 0.2)}${end({ fill: "#ffb224" })}${write(t.total(total), W / 2, H / 2 + 26, mobile ? 2 : 3, { anchor: "middle" })}</g>`);

  /* Grid and month names, on the same squares as the GitHub graph */
  let dots = ""; weeks.forEach((w, i) => w.forEach((d) => { dots += `M${i * CELL + 14} ${row(d.row) - 2}h4v4h-4z`; }));
  let names = "", seen = ""; weeks.forEach((w, i) => { const m = w[0].date.slice(0, 7); if (m !== seen && +w[0].date.slice(8) < 8) names += write(months[+m.slice(5) - 1], i * CELL + 10, H - 24, 2, { fill: "#8a93b8" }); seen = m; });
  // Behind the graph: Marseille, the sea, then Montréal from the week I arrived.
  const ground = H - 38, shore = weekOf(STORY.arrival), sea = (shore < 0 ? weeks.length + 30 : shore) * CELL;
  let waves = ""; for (let x = -W, n = 0; x < sea; x += 20, n++) waves += `M${x + n % 3 * 4} ${ground + n % 2 * 4}h12v2h-12z`;
  const land = shore < 0 ? "" : `<path fill="${COLORS[3]}" d="M${sea} ${ground - 1}h${(weeks.length + 30) * CELL - sea}v3h-${(weeks.length + 30) * CELL - sea}z"/>`;
  const scenes = STORY.scenes.map(([date, id]) => [weekOf(date), id]).filter(([w]) => w >= 0).map(([w, id]) => `<use href="#${id}" x="${w * CELL}" y="${ground - STORY.art[id].length * 4 + 6}"/>`).join("");
  const grid = `${scenes}<path fill="#1f2f5e" d="${waves}"/>${land}<path fill="#2a3160" d="${dots}"/>${names}`;

  const stars = [["#39406b", 2, 46, 26], ["#6b78b0", 4, 26, 13], ["#c9d4ff", 8, 12, 6]].map(([c, len, n, sec]) => {
    let d = ""; for (let i = 0; i < (mobile ? n / 2 : n); i++) { const x = r1(rnd() * W), v = r1(rnd() * H); d += `M${x} ${v}h${len}v2h-${len}zM${r1(x + W)} ${v}h${len}v2h-${len}z`; }
    return `<path fill="${c}" d="${d}">${still ? "" : `<animateTransform attributeName="transform" type="translate" dur="${sec}s" repeatCount="indefinite" values="0 0;-${W} 0"/>`}</path>`;
  }).join("");

  const centred = (id, s) => `<g id="${id}"><g transform="translate(${-ART[id][0].length * s / 2} ${-ART[id].length * s / 2})">${pixels(ART[id], s)}</g></g>`;
  const burst = (n, spread, size, colours) => { let out = ""; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + spread, q = spread * (0.5 + 0.5 * ((i * 7) % 5) / 4); out += `<path fill="${colours[i % colours.length]}" d="M${r1(Math.cos(a) * q)} ${r1(Math.sin(a) * q)}h${size}v${size}h-${size}z"/>`; } return out; };
  const defs = `<g id="ship">${pixels(ART.ship, 2.5)}</g>${["e1", "e2", "e3", "e4"].map((e) => centred(e, e === "e1" ? 3 : 2.5)).join("")}${bosses.map((b, i) => `<g id="${bossId(b, i)}">${pixels(STORY.art[STORY.bosses[b.date]?.[1]] ?? bossArt(i + 1), px)}</g>`).join("")}${[...new Set(STORY.scenes.map(([, id]) => id))].map((id) => `<g id="${id}">${pixels(STORY.art[id], 4)}</g>`).join("")}
<g id="b0"><path fill="#fff" d="M-8-4h4v-4h8v4h4v8h-4v4h-8v-4h-4z"/></g><g id="b1">${burst(12, 16, 5, ["#fff27a", "#ff9f1c"])}</g><g id="b2">${burst(14, 27, 3, ["#ff9f1c", "#a4262c"])}</g>
<g id="rocket"><path fill="#ff9f1c" d="M-14-1.500h6v3h-6z"/><path fill="#e9edf5" d="M-8-2.500h11v5h-11z"/><path fill="#e5383b" d="M3-1.500h4v3h-4z"/></g>`;

  let scene;
  if (still) {
    const from = mobile ? 9 : 17, x0 = W - from * CELL - 8, near = foes.slice(-from).flat(), target = near.find((d) => d.row === 3) ?? near[0], sy = row(target.row);
    scene = `<g transform="translate(${x0 - (weeks.length - from) * CELL} 0)">${grid}${near.map((d) => `<use href="#e${d.level}" x="${d.w * CELL + 16}" y="${row(d.row)}"/>`).join("")}</g>
<path stroke="#5fe1ff" stroke-width="3" d="M${nose + 14} ${sy}h26"/><path fill="#ffd24a" d="M${shipX - 9} ${sy - 3}h8v5h-8z"/><use href="#ship" x="${shipX}" y="${sy - 10}"/>
${write(String(total).padStart(4, "0"), 14, 14, 2, { fill: "#5fe1ff" })}${write(t.title, W - 14, 14, 2, { anchor: "end" })}`;
  } else scene = `<g>${slide(scroll)}${grid}${world.join("\n")}</g>
${arena.join("\n")}
${shots.join("\n")}
<g>${slide(ship)}<g transform="translate(${shipX} 0)"><path fill="#ffd24a" d="M-9 7h8v5h-8z"><animate attributeName="opacity" dur="0.16s" repeatCount="indefinite" calcMode="discrete" values="1;0.3"/></path><use href="#ship"/></g></g>
${hud.join("\n")}`;

  /* Ticket: dark frame, amber stub, a notch on each side. The stub's lettering is already outlined. */
  const pad = mobile ? 12 : 22, FW = W + pad * 2, screen = H + pad * 2, stub = mobile ? 118 : 78, FH = screen + stub;
  const lettering = (await readFile(new URL(`./data/ticket-rtype-${lang}${mobile ? "-mobile" : ""}.svg`, import.meta.url), "utf8")).trim();
  const frame = `M16 0H${FW - 16}A16 16 0 0 1 ${FW} 16V${screen - 11}A11 11 0 0 0 ${FW} ${screen + 11}V${FH - 16}A16 16 0 0 1 ${FW - 16} ${FH}H16A16 16 0 0 1 0 ${FH - 16}V${screen + 11}A11 11 0 0 0 0 ${screen - 11}V16A16 16 0 0 1 16 0Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FW} ${FH}" width="${FW}" height="${FH}" role="img" aria-label="${t.label(total)}">
<defs>${defs}<clipPath id="ticket"><path d="${frame}"/></clipPath><clipPath id="screen"><rect width="${W}" height="${H}" rx="8"/></clipPath></defs>
<g clip-path="url(#ticket)"><path fill="#17130c" d="M0 0h${FW}v${screen}H0z"/>
<g transform="translate(${pad} ${pad})" clip-path="url(#screen)"><path fill="#04050d" d="M0 0h${W}v${H}H0z"/>
${stars}
${scene}
</g>
<path fill="#ffb224" d="M0 ${screen}h${FW}v${stub}H0z"/><path stroke="#17130c" stroke-width="3" stroke-dasharray="6 4" d="M20 ${screen}H${FW - 20}"/>
<g transform="translate(0 ${screen})">${lettering}</g></g>
</svg>
`;
}

const year = (await fromPublicPage().catch((e) => { console.warn(`${e.message}; using the API`); return fromApi(); })).sort((a, b) => a.date < b.date ? -1 : 1);
// Drop the quiet weeks before the first active one, so the level opens on enemies.
const days = year.slice(Math.max(0, year.findIndex((d) => d.count) - new Date(year.find((d) => d.count)?.date ?? year[0].date).getUTCDay()));
await mkdir(new URL("../assets/level/", import.meta.url), { recursive: true });
for (const lang of ["en", "fr"]) for (const mobile of [false, true]) for (const still of [false, true]) {
  const svg = await build(days, lang, mobile, still);
  await writeFile(new URL(`../assets/level/rtype-${lang}${mobile ? "-mobile" : ""}${still ? "-still" : ""}.svg`, import.meta.url), svg);
}
// The playable version on my portfolio (play.html) reads this file: [date, contributions, level] for each active day.
const active = days.filter((d) => d.count).map((d) => `[${JSON.stringify(d.date)},${d.count},${d.level}]`);
await writeFile(new URL("../assets/level/year.json", import.meta.url), `{"days":[\n${active.join(",\n")}\n],\n"story":${JSON.stringify(STORY)}}\n`);
console.log(`R-Type level: ${days.reduce((n, d) => n + d.count, 0)} contributions over ${days.filter((d) => d.count).length} active days`);
