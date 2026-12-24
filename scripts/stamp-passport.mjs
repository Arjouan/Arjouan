// Adds or removes a visitor's stamp, then redraws assets/trip/visitors-{en,fr}{-mobile}.svg.
// The visitor-stamps workflow runs it when I add or remove the "approved stamp" label on an issue.
// Without an event (run by hand) it only redraws. Everything typed by visitors is treated as untrusted text.
import { readFile, writeFile } from "node:fs/promises";

const root = new URL(process.env.STAMPS_ROOT ? `file://${process.env.STAMPS_ROOT}/` : "../", import.meta.url);
const LETTERS = JSON.parse(await readFile(new URL("./data/lettering.json", import.meta.url), "utf8"));
const file = new URL("data/stamps.json", root);
let stamps = JSON.parse(await readFile(file, "utf8"));

/* ---------- Read the issue ---------- */
const known = (ch) => ch === " " || (ch in LETTERS.title && ch in LETTERS.text);
// Text we can't draw in full (another alphabet, emoji) falls back instead of showing half a word.
function clean(value, max, fallback) {
  const text = (value ?? "").normalize("NFC").replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
  return text && text !== "_No response_" && [...text].every(known) ? [...text].slice(0, max).join("").trim() : fallback;
}
export function readIssue(issue) {
  const body = (issue.body ?? "").replace(/\r/g, ""), field = (label) => body.split(`### ${label}\n`)[1]?.trim().split("\n")[0];
  const login = issue.user.login.replace(/[^A-Za-z0-9-]/g, "").slice(0, 39), shape = field("Shape / Forme") ?? "";
  return {
    issue: +issue.number, login, name: clean(field("Name / Nom"), 16, login.slice(0, 16)), from: clean(field("From / De"), 20, ""),
    shape: /^Rect/.test(shape) ? "rectangle" : /^Hex/.test(shape) ? "hexagon" : "round", date: String(issue.created_at).slice(0, 10),
  };
}
if (process.env.GITHUB_EVENT_PATH && process.env.GITHUB_EVENT_NAME === "issues") {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, "utf8")), stamp = readIssue(event.issue);
  if (event.label?.name !== "approved stamp") throw new Error("not an approved stamp");
  if (event.action === "labeled") stamps = [...stamps.filter((s) => s.login !== stamp.login), stamp]; // one stamp per visitor
  else if (event.action === "unlabeled") stamps = stamps.filter((s) => s.issue !== stamp.issue);
  await writeFile(file, `${JSON.stringify(stamps, null, 2)}\n`);
}

/* ---------- Draw ---------- */
const TEXT = {
  en: { title: "Visitors", none: "The first stamp is yours", count: (n) => `${n} ${n === 1 ? "stamp" : "stamps"}`, slot: ["Your stamp", "here"], months: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec" },
  fr: { title: "Visiteurs", none: "Le premier tampon est à vous", count: (n) => `${n} ${n === 1 ? "tampon" : "tampons"}`, slot: ["Votre tampon", "ici"], months: "Janv. Févr. Mars Avr. Mai Juin Juil. Août Sept. Oct. Nov. Déc." },
};
const INKS = ["#9c3d10", "#17130c", "#80540a", "#1f5c50"];
const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const r = (n) => +n.toFixed(2);
function write(text, x, y, size, { font = "text", max = 1e9, anchor = "middle", fill = "currentColor" } = {}) {
  const tight = font === "title" ? -3.5 : 0, set = LETTERS[font], step = (c) => (c === " " ? 26 : set[c][0]) + tight;
  const wide = [...text].reduce((n, c) => n + step(c), 0) - tight, k = Math.min(size / 100, max / wide);
  let at = anchor === "middle" ? -wide / 2 : anchor === "end" ? -wide : 0, d = "";
  for (const c of text) { if (c !== " ") d += `<path transform="translate(${r(at)})" d="${set[c][1]}"/>`; at += step(c); }
  return `<g fill="${fill}" transform="translate(${r(x)} ${r(y)}) scale(${+k.toFixed(4)})">${d}</g>`;
}
const SHAPES = {
  rectangle: { max: 146, art: `<rect x="-86" y="-49" width="172" height="98" rx="9"/><rect x="-79" y="-42" width="158" height="84" rx="4" stroke-width="1.2"/>` },
  hexagon: { max: 122, art: `<path d="M-90 0L-62 -51H62L90 0L62 51H-62Z"/><path d="M-81 0L-57 -44H57L81 0L57 44H-57Z" stroke-width="1.2"/>` },
  round: { max: 100, art: `<circle r="62"/><circle r="55" stroke-width="1.2"/>` },
};
function stampArt(s, t) {
  const { art, max } = SHAPES[s.shape] ?? SHAPES.round, day = `${+s.date.slice(8)} ${t.months.split(" ")[+s.date.slice(5, 7) - 1]} ${s.date.slice(0, 4)}`;
  return `<g fill="none" stroke="currentColor" stroke-width="3">${art}</g>${write(s.name, 0, s.from ? -6 : 0, 25, { font: "title", max })}<path stroke="currentColor" stroke-width="1.5" d="M${-max * 0.42} ${s.from ? 4 : 10}h${max * 0.84}"/>${s.from ? write(s.from, 0, 20, 14, { max: max * 0.92 }) : ""}${write(day, 0, s.from ? 36 : 28, 12, { max: max * 0.75 })}`;
}
export function draw(list, lang, mobile) {
  const t = TEXT[lang], W = mobile ? 390 : 900, cols = mobile ? 2 : 4, most = mobile ? 5 : 7, shown = list.slice(-most).reverse();
  const rows = Math.max(1, Math.ceil((shown.length + 1) / cols)), bar = 54, cw = (W - (mobile ? 8 : 32)) / cols, ch = 150, H = bar + 14 + rows * ch + 6;
  const cell = (i) => [(mobile ? 4 : 16) + cw * (i % cols + 0.5), bar + 10 + ch * (Math.floor(i / cols) + 0.5)], fit = mobile ? 0.93 : 1;
  let waves = ""; for (let y = bar + 10; y < H + 8; y += 12) { waves += `M0 ${y}`; for (let x = 0; x < W; x += 40) waves += "q10 -7 20 0t20 0"; }
  const inked = shown.map((s, i) => { const [x, y] = cell(i); return `<g transform="translate(${r(x)} ${r(y)}) rotate(${[-6, 5, -3, 7, 4, -7, 3][s.issue % 7]}) scale(${fit})" color="${INKS[s.issue % INKS.length]}">${stampArt(s, t)}</g>`; }).join("\n");
  const [sx, sy] = cell(shown.length);
  const slot = `<g transform="translate(${r(sx)} ${r(sy)}) scale(${fit})" color="#6d5f49"><rect x="-86" y="-49" width="172" height="98" rx="9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="7 6"/>${write(t.slot[0], 0, -2, 20, { font: "title", max: 140 })}${write(t.slot[1], 0, 22, 20, { font: "title" })}</g>`;
  let empty = ""; for (let i = shown.length + 1; i < cols * rows; i++) { const [x, y] = cell(i); empty += `<rect x="${r(x - 86 * fit)}" y="${r(y - 49 * fit)}" width="${r(172 * fit)}" height="${r(98 * fit)}" rx="9"/>`; }
  const who = shown.map((s) => s.name + (s.from ? ` (${s.from})` : "")).join(", ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escape(`${t.title}: ${list.length ? `${t.count(list.length)}. ${who}` : t.none}`)}">
<defs><clipPath id="page"><rect width="${W}" height="${H}" rx="16"/></clipPath><filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 7.1"/><feComposite in="SourceGraphic" operator="in"/></filter></defs>
<g clip-path="url(#page)"><path fill="#f5efe4" d="M0 0h${W}v${H}H0z"/><path fill="none" stroke="#e9dcc2" d="${waves}"/><path fill="#ffb224" d="M0 0h${W}v${bar}H0z"/>
${write(t.title, mobile ? 20 : 34, 36, 25, { font: "title", anchor: "start", fill: "#17130c" })}${write(list.length ? t.count(list.length) : t.none, W - (mobile ? 20 : 34), 34, mobile ? 15 : 17, { anchor: "end", fill: "#17130c" })}
<g filter="url(#ink)">${inked}</g>
<g fill="none" stroke="#dccba6" stroke-width="2" stroke-dasharray="3 7">${empty}</g>${slot}</g>
</svg>
`;
}
for (const lang of ["en", "fr"]) for (const mobile of [false, true]) await writeFile(new URL(`assets/trip/visitors-${lang}${mobile ? "-mobile" : ""}.svg`, root), draw(stamps, lang, mobile));
console.log(`Visitor stamps: ${stamps.length}`);
