// What keeps watch on the staff screens: a name on every screen, the check of the log, and who opened much and helped little.
import { $, $$, esc, clock, modal, calm } from "./ui.js";
import { sound } from "./sound.js";
import * as A from "./api.js";

// ---------- a name on every screen ----------
// Name, computer and time are printed faintly over everything, so a photo of a screen shows whose it was and when.
// Taking it off with the browser's own tools brings it straight back, and the manager is told. No web page can stop somebody
// who takes the browser itself apart, but that is no accident, and every student they open is still in the log.
let mark, eye, timer, redraw, told = 0;
const PLAIN = { display: "block", visibility: "visible", opacity: "1", position: "fixed", "z-index": "45", "clip-path": "none", transform: "none", translate: "none", scale: "none", rotate: "none", filter: "none", "mask-image": "none", "mix-blend-mode": "normal", "background-size": "auto", "background-repeat": "repeat", "background-position": "0px 0px" };
export function sign(me, tell) {
  unsign();
  const draw = () => {
    const now = Date.now(), text = `${me.name}, ${me.device}, ${new Date(now).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${clock(now)}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="430" height="190"><text transform="translate(22 168) rotate(-18)" font-family="sans-serif" font-size="13" fill="${document.documentElement.dataset.theme === "quartz" ? "#3730a3" : "#a9fff4"}" fill-opacity=".055">${esc(text)}</text></svg>`;
    document.documentElement.style.setProperty("--mark", `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  };
  const place = () => { mark = document.createElement("div"); mark.id = "mark"; mark.setAttribute("aria-hidden", "true"); for (const [k, v] of Object.entries(PLAIN)) mark.style.setProperty(k, v, "important"); document.body.append(mark); eye.observe(document.body, { childList: true }); eye.observe(mark, { attributes: true }); eye.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] }); };
  const there = () => {
    if (!mark.isConnected) return false;
    const c = getComputedStyle(mark), r = mark.getBoundingClientRect(), page = document.documentElement;
    return c.backgroundImage.startsWith("url") && r.left <= 0 && r.top <= 0 && r.right >= page.clientWidth - 1 && r.bottom >= innerHeight - 1 && Object.entries(PLAIN).every(([k, v]) => ["", v, v.replaceAll("0px", "0%")].includes(c.getPropertyValue(k)));
  };
  const look = () => {
    if (there()) return;
    eye.disconnect(); mark.remove(); draw(); place();
    if (Date.now() - told > 5000) { told = Date.now(); tell(); }
  };
  eye = new MutationObserver(look);
  redraw = draw; addEventListener("themed", redraw); // light on light would be a name nobody can read
  let n = 0; draw(); place(); timer = setInterval(() => { if (++n % 15 === 0) draw(); look(); }, 2000);
}
export function unsign() { removeEventListener("themed", redraw); eye?.disconnect(); clearInterval(timer); mark?.remove(); mark = eye = null; }

// ---------- opened, and helped ----------
// The last half hour of each person, read from the log the manager already has.
export function looks(S) {
  const from = Date.now() - 30 * 60e3, by = {};
  for (const r of S.audit) {
    if (r.ts < from) break; // the newest come first
    const p = (by[r.who] ||= { opened: new Set(), helped: new Set() });
    if (r.action === "Opened a student") p.opened.add(r.target); else if (r.helped) p.helped.add(r.target);
  }
  return by;
}
export function dots(p) {
  if (!p?.opened.size) return "";
  const n = p.opened.size, helped = [...p.opened].filter((x) => p.helped.has(x)).length;
  return `<i class="looks" role="img" title="${n} opened in the last half hour, ${helped} helped" aria-label="${n} opened in the last half hour, ${helped} helped">${"<i class=\"y\"></i>".repeat(Math.min(helped, 24))}${"<i></i>".repeat(Math.min(n - helped, 24 - Math.min(helped, 24)))}</i>`;
}

// ---------- the office as a circle ----------
// Inside are the devices that may work, on the line are the ones asking to join, and outside is whoever was turned away today.
const TURNED = /^Blocked: (unregistered device|outside the office|a copied login)/;
export function radar(S) {
  const now = Date.now(), inside = S.devices.filter((d) => d.status === "approved" && d.near), door = S.devices.filter((d) => d.status === "pending"), out = S.alerts.filter((r) => TURNED.test(r.action) && now - r.ts < 864e5);
  const dot = (kind, i, r, title, live) => { const a = ((i * 137.5 - 60) * Math.PI) / 180; return `<g class="${kind}${live ? " live" : ""}" transform="translate(${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)})"><title>${esc(title)}</title><circle r="4"/></g>`; };
  const text = `${inside.length} inside, ${out.length} turned away today`;
  return `<div class="radar" role="img" aria-label="Office network: ${text}"><div><i style="animation-delay:-${now % 6000}ms"></i><svg viewBox="-100 -100 200 200"><circle class="rim" r="62"/><circle class="in-rim" r="40"/><circle class="in-rim" r="19"/>
    ${inside.slice(0, 30).map((d, i) => dot("in", i, i ? 19 + 33 * Math.sqrt(i / Math.max(6, inside.length)) : 0, `${d.label}, registered`)).join("")}${door.slice(0, 8).map((d, i) => dot("ask", i, 62, `${d.label}, asking to join`)).join("")}${out.slice(0, 18).map((r) => dot("off", r.seq, 77 + (r.seq % 3) * 8, `${r.who}, ${clock(r.ts)}: ${r.action.slice(9)}`, now - r.ts < 3000)).join("")}</svg></div><p>${text}</p></div>`;
}

// ---------- the log ----------
// This browser remembers the newest seal it has seen. Somebody with the keys to the server could seal the whole log
// again, but they cannot change what this computer remembers. A new seal is only remembered once it fits the old one.
const KEY = "educrm:seal:" + A.office;
export const recall = () => { try { return JSON.parse(localStorage.getItem(KEY)) || undefined; } catch {} };
export const remember = (r) => { try { localStorage.setItem(KEY, JSON.stringify({ seq: r.seq, hash: r.hash })); } catch {} };
// Compares what it remembers with the log it was just sent. After a longer break that entry is not in it, and the server is asked
// to walk back to it. Gives the entry that does not fit, or 0.
export async function forged(S) {
  const s = recall(), r = s && S.audit.find((a) => a.seq === s.seq);
  if (!s || r) return !s || r.hash === s.hash ? 0 : s.seq;
  if (s.seq > S.auditTotal) return s.seq;
  const v = await A.api("POST", "/verify", { seen: s }).catch(() => ({ ok: true })); return v.ok ? 0 : v.at;
}
export const verdict = (r) => (r.ok ? `${r.from > 1 ? `The newest ${r.count}` : `All ${r.count}`} entries are intact. Each one is sealed with the one before it.`
  : { changed: `Entry ${r.at} was changed after it was written. Its seal no longer fits.`, removed: `Entry ${r.at} is missing. The next entry is sealed to it.`, rebuilt: `This log was written again. This computer remembers another seal for entry ${r.at}.` }[r.how]);

const wait = (ms) => new Promise((ok) => setTimeout(ok, calm ? 0 : ms));
const block = (r) => `<li data-seq="${r.seq}"><b>${r.seq}</b><p>${esc(r.action)}</p><em>${esc(r.who)}</em><code>${esc(r.seal)}</code></li>`;
// Lets the manager play the thief, on a copy. The check that catches them is the one the real log gets.
export function cheat(S) {
  modal(`<h2>Try to cheat the log</h2><p>Say somebody stole the keys to the server. How would they hide what happened? This runs on a copy.</p>
    <div class="row" id="ways"><button class="btn line" data-how="edit">Change an entry</button><button class="btn line" data-how="remove">Delete an entry</button><button class="btn line" data-how="rebuild">Write it all again</button></div>
    <ol class="chain" id="chain">${S.audit.slice(0, 5).reverse().map((r) => block({ ...r, seal: r.hash.slice(0, 6) })).join("")}</ol><p id="cv" role="status">Each entry carries a seal made from its own words and the seal before it.</p>`, (d) => {
    d.classList.add("cheat");
    const chain = $("#chain", d), say = (t, kind = "") => { $("#cv", d).className = kind; $("#cv", d).textContent = t; }, at = (seq) => $(`[data-seq="${seq}"]`, chain), ways = $$("[data-how]", d);
    ways.forEach((b) => (b.onclick = async () => {
      const how = b.dataset.how; ways.forEach((x) => { x.disabled = true; x.setAttribute("aria-pressed", x === b); });
      const old = recall(), r = await A.api("POST", "/cheat", { how, seen: old }).catch((e) => (say(e.message, "late"), null));
      if (r) {
        chain.innerHTML = r.before.map(block).join(""); say("The thief is at work."); await wait(700);
        const target = at(r.at); target.classList.add("hit"); sound("tick"); await wait(520);
        if (how === "remove") { target.classList.add("gone"); await wait(360); target.remove(); }
        for (const n of r.after) {
          const el = at(n.seq), code = $("code", el); if ($("p", el).textContent !== n.action) $("p", el).textContent = n.action;
          if (code.textContent !== n.seal) { code.textContent = n.seal; el.classList.add("new"); sound("tick"); await wait(170); }
        }
        await wait(500); say("Now the check walks along the seals."); await wait(500);
        for (const el of $$("li", chain)) {
          const n = Number(el.dataset.seq), bad = r.found.how !== "rebuilt" && (how === "remove" ? n > r.found.at : n === r.found.at);
          el.classList.remove("hit", "new"); el.classList.add(bad ? "bad" : "fit"); sound(bad ? "block" : "tick"); await wait(280);
          if (bad) break;
        }
        if (r.found.how === "rebuilt") { chain.insertAdjacentHTML("beforeend", `<li class="mem bad"><b>${r.found.at}</b><p>What this computer remembers</p><em>From before</em><code>${esc(old.hash.slice(0, 6))}</code></li>`); sound("block"); await wait(300); }
        say(r.found.ok ? "This one got through." : "Caught. " + verdict(r.found), r.found.ok ? "late" : "good");
      }
      ways.forEach((x) => (x.disabled = false));
    }));
  });
}
