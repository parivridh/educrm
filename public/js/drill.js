// The break-in drill. Every line is a real attack, sent from this browser to this office's own server,
// and the answer on screen is the answer the server gave. The manager can run it at any time.
import { $, $$, esc, icon, halo, calm } from "./ui.js";
import { sound } from "./sound.js";
import * as A from "./api.js";

const get = (path, headers) => A.open("GET", path, null, headers);
const fake = async (channel) => { const r = await fetch(`/hooks/${A.office}/${channel}`, { method: "POST", body: "{}" }); if (!r.ok) throw Object.assign(new Error((await r.json()).error), { status: r.status }); };
const note = (S, text) => A.api("POST", `/lead/${S.leads[0].id}/send`, { channel: "note", text });
// Title, what the attacker does, and the attack itself. An attack that is answered without an error got in.
const ATTACKS = [
  ["Read the student list without signing in", "Just asks the server for it", () => get("/state", {})],
  ["Sign in on an unknown laptop", "A real name, but the office never registered the laptop", async (S) => A.proof("/login", { user: S.me.id }, { key: await A.newKey(), id: "ffffffffffff" })],
  ["Sign in from home", "A registered laptop, on another network", (S) => A.proof("/login", { user: S.me.id }, { headers: { "x-demo-outside": "1" } })],
  ["Trick sign-in with database code", "Types ' OR 1=1 -- as the name", () => A.proof("/login", { user: "' OR 1=1 --" })],
  ["Copy a login to another laptop", "A working login, used by a computer that does not hold the key", async () => get("/state", await A.seal("GET", "/state", "", { key: await A.newKey() }))],
  ["Send a captured request again", "The same signed request again, then with its signature respelled", async () => { const h = await A.seal("GET", "/ice"); await get("/ice", h).catch(() => {}); if (await get("/ice", h).then(() => true, () => false)) return; return get("/ice", { ...h, "x-sig": h["x-sig"] + "=" }); }],
  ["Change a request on its way", "Signed for one thing, sent for another", async () => get("/state", await A.seal("GET", "/ice"))],
  ["Use an old recording", "Signed correctly, one minute ago", async () => get("/state", await A.seal("GET", "/state", "", { ts: Date.now() - 6e4 }))],
  ["Guess a student’s private chat link", "A random key", () => get("/me", { "x-portal": A.guess() })],
  ["Guess a front desk code", "The code a student scans at the office", () => A.open("POST", "/desk/open", { code: A.guess().slice(0, 20) })],
  ["Fake a WhatsApp message", "A message with no signature from WhatsApp", () => fake("whatsapp")],
  ["Fake an email from a student", "A message that did not come through the college’s own inbox", () => fake("email")],
  ["Type in a student’s phone number", "Only the student can, on their own phone", () => A.api("POST", "/walkin", { name: "Break-in drill", phone: "9876543210" })],
  ["Send a number out in Hindi digits", "Writes ९८७६५ ४३२१० in a note", (S) => note(S, "Call me on ९८७६५ ४३२१०")],
  ["Spell a number out in words", "Writes nine eight seven six five and so on", (S) => note(S, "Call me on nine eight seven six five four three two one zero")],
  ["Disguise an email address", "Writes “ravi at gmail dot com”", (S) => note(S, "Write to ravi at gmail dot com")],
  ["Download everything as the manager", "Even the boss cannot", () => A.api("POST", "/export")],
  ["Wipe the activity log", "Nobody can, not even the manager", () => A.api("POST", "/log/clear", {})],
];
// Looks through everything this screen knows for a full phone number or email.
const readable = (v) => (typeof v === "string" ? /\d{10}/.test(v.replace(/[\s().+-]/g, "")) && !/^[a-f0-9]{12,}$/.test(v) || /[\w.+-]+@[\w-]+\.\w+/.test(v) ? 1 : 0 : v && typeof v === "object" ? Object.values(v).reduce((n, x) => n + readable(x), 0) : 0);

let running = false;
export const drilling = () => running;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function drill(S, toLog) {
  if (running) return;
  const el = document.createElement("dialog"); el.className = "drill"; el.setAttribute("aria-label", "Break-in drill");
  el.innerHTML = `<button class="x" id="dx" aria-label="Close">${icon("close")}</button>
    <div class="d-stage"><div class="d-shield">${halo(520)}<div class="d-num"><b id="dn">0</b><span>stopped</span></div></div></div>
    <section tabindex="-1" autofocus><h2 id="dh">Attacking this office</h2><p id="dp">These are real attacks, sent from this browser to your own server.</p>
      <ol>${ATTACKS.map(([t, how]) => `<li><i></i><span><b>${esc(t)}</b><em>${esc(how)}</em></span><strong></strong></li>`).join("")}</ol>
      <div class="d-end" id="de" role="status"></div></section>`;
  document.body.append(el); el.showModal();
  let open = true; running = true;
  const close = () => { open = false; running = false; el.close(); el.remove(); sound("hush"); };
  el.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); $("#dx", el).onclick = close;
  const stage = $(".d-stage", el), rows = $$("li", el);
  let stopped = 0;
  await A.api("POST", "/drill", {}).catch(() => {});
  await wait(calm ? 100 : 900);
  for (const [i, [, , attack]] of ATTACKS.entries()) {
    if (!open) return;
    rows[i].className = "now"; rows[i].scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    const flight = strike(stage, i), t0 = performance.now();
    const answer = await attack(S).then(() => null, (e) => e), ms = Math.max(1, Math.round(performance.now() - t0));
    await flight; if (!open) return;
    const ok = answer && answer.status >= 400 && answer.status < 500; stopped += ok ? 1 : 0;
    rows[i].className = ok ? "ok" : "bad"; $("strong", rows[i]).textContent = ok ? `Refused in ${ms} ms` : answer ? "No answer" : "Got in"; rows[i].title = answer?.message || "";
    $("#dn", el).textContent = stopped; sound(ok ? "block" : "alarm"); if (ok) spark(stage, i);
    await wait(calm ? 60 : 210);
  }
  const found = readable({ ...S, files: [], mail: "" });
  await A.api("POST", "/drill", { done: true, tried: ATTACKS.length, stopped }).catch(() => {});
  if (!open) return;
  running = false; const all = stopped === ATTACKS.length; el.classList.add(all ? "won" : "lost"); if (all) sound("win");
  $("#dh", el).textContent = all ? `${stopped} attacks. All refused.` : `${ATTACKS.length - stopped} of ${ATTACKS.length} attacks got through`;
  $("#dp", el).textContent = found ? `This screen holds ${found} readable numbers or emails.` : `We also searched everything this screen knows about ${S.leads.length} students. It holds no phone number or email, not even one digit of one.`;
  $("#de", el).innerHTML = `<button class="btn main" id="dl">See it in the log</button><button class="btn line" id="da">Attack again</button>`;
  $("#dl", el).onclick = () => { close(); toLog(); };
  $("#da", el).onclick = () => { close(); drill(S, toLog); }; $("#dl", el).focus({ preventScroll: true });
}

// A red bolt flies in from the edge and breaks on the shield.
const angle = (i) => (i * 137.5 * Math.PI) / 180;
function strike(stage, i) {
  if (calm) return Promise.resolve();
  const b = document.createElement("i"), r = stage.getBoundingClientRect(), shield = $(".d-shield", stage).getBoundingClientRect().width / 2, a = angle(i), far = Math.hypot(r.width, r.height) / 2 + 60;
  b.className = "dart"; stage.append(b);
  const at = (d) => `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${a}rad)`;
  return b.animate([{ transform: at(far), opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: at(shield * 0.98), opacity: 1 }], { duration: 430, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" }).finished.then(() => b.remove());
}
function spark(stage, i) {
  if (calm) return;
  const shield = $(".d-shield", stage), R = shield.getBoundingClientRect().width / 2, a = angle(i), x = Math.cos(a) * R, y = Math.sin(a) * R;
  shield.animate([{ transform: `translate(${-Math.cos(a) * 9}px,${-Math.sin(a) * 9}px) scale(.985)`, filter: "drop-shadow(0 0 46px rgba(47,224,207,.95))" }, { transform: "none", filter: "drop-shadow(0 0 22px rgba(47,224,207,.35))" }], { duration: 420, easing: "cubic-bezier(.23,1,.32,1)" });
  const ring = document.createElement("i"); ring.className = "ringhit"; ring.style.cssText = `left:calc(50% + ${x}px);top:calc(50% + ${y}px)`; stage.append(ring); ring.onanimationend = () => ring.remove();
  for (let k = 0; k < 9; k++) {
    const p = document.createElement("i"), b = a + (Math.random() - 0.5) * 2.1, d = 50 + Math.random() * 110; p.className = "sp"; stage.append(p);
    p.animate([{ transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1 }, { transform: `translate(${x + Math.cos(b) * d}px,${y + Math.sin(b) * d}px) scale(.2)`, opacity: 0 }], { duration: 420 + Math.random() * 260, easing: "cubic-bezier(.15,.8,.3,1)" }).onfinish = () => p.remove();
  }
}
