// The counsellor's side of student documents: ask for them, look at them, say whether they are right. There is no way to save one.
import { stamp } from "./lively.js";
import { $, $$, esc, icon, modal, toast, day, CH } from "./ui.js";
import { PAPERS, REASONS, ASKED, SENT, RIGHT, AGAIN, papersOf, toCheck } from "./papers.js";
import { grip, hand } from "./queue.js";
import * as A from "./api.js";

const first = (l) => l.name.split(" ")[0];
const STATE = { [ASKED]: ["asked", "Asked"], [SENT]: ["warn", "To check"], [RIGHT]: ["ok", "Looks right"], [AGAIN]: ["bad", "Asked again"] };
export const kindOf = (name) => Object.keys(PAPERS).find((k) => PAPERS[k] === name);

// The box in the student's details.
export function papersBox(l) {
  const list = papersOf(l), ok = list.filter((p) => p.s === RIGHT).length, open = list.some((p) => p.s !== RIGHT && p.s !== SENT);
  return `<section class="pp"><h3>Documents<b>${ok} of ${list.length} checked</b></h3><ul>${list.map((p) => { const [tone, says] = STATE[p.s] || ["", "Not asked"], has = p.s >= SENT; const free = p.s !== RIGHT && hand(l, "paper:" + p.kind); return `<li${free ? ` class="qd1"${free}` : ""}>${free ? grip("paper:" + p.kind, p.name) : ""}<span>${esc(p.name)}</span>${has ? `<button type="button" class="btn line mini ${p.s === SENT ? "todo" : ""}" data-paper="${p.kind}" aria-label="${p.s === SENT ? "Check" : "View"} the ${esc(p.name)}">${p.s === SENT ? "Check" : "View"}</button>` : ""}${p.s === SENT ? "" : p.s === RIGHT ? `<em class="ok" title="${says}" role="img" aria-label="${says}">${icon("check")}</em>` : `<em class="${tone}"${p.why ? ` title="${esc(p.why)}"` : ""}>${says}</em>`}</li>`; }).join("")}</ul>${open && !l.stop ? `<button type="button" class="btn line" data-askfor>${icon("file")}Ask for documents</button>` : ""}</section>`;
}
export function bindPapers(el, l, app, best) {
  $$("[data-paper]", el).forEach((b) => (b.onclick = () => view(l, b.dataset.paper, app)));
  const ask = $("[data-askfor]", el); if (ask) ask.onclick = () => askFor(l, app, best);
}

// Which ones, and by which channel. They get a private link to their own page, or see it there at once.
function askFor(l, app, best) {
  const list = papersOf(l).filter((p) => p.s !== SENT && p.s !== RIGHT), ways = [["chat", !!l.chat && !l.guest], ["whatsapp", !!l.phone], ["sms", !!l.phone], ["email", !!l.email]].filter(([, ok]) => ok).map(([ch]) => ch);
  if (!ways.length) return app.askNumber(l);
  let by = ways.includes(best) ? best : ways[0];
  modal(`<h2>Ask ${esc(first(l))} for documents</h2><p>They take a photo on their own phone. It goes straight into this office and nowhere else.</p><form class="form">
    <fieldset class="picks"><legend>Documents</legend>${list.map((p) => `<label><input type="checkbox" name="kind" value="${p.kind}" checked><span>${esc(p.name)}</span></label>`).join("")}</fieldset>
    <fieldset class="picks"><legend>Send it by</legend><div class="opts">${ways.map((ch) => `<button type="button" data-by="${ch}" aria-pressed="${ch === by}">${icon(ch)}${ch === "chat" ? "Their page" : CH[ch]}</button>`).join("")}</div></fieldset>
    <button class="btn main wide">Send the request</button><p class="err" role="alert"></p></form>`, (d, close) => {
    $$("[data-by]", d).forEach((b) => (b.onclick = () => { by = b.dataset.by; $$("[data-by]", d).forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    $("form", d).onsubmit = async (e) => {
      e.preventDefault(); const kinds = $$("[name=kind]:checked", d).map((x) => x.value), b = $(".btn.main", d); if (!kinds.length) return ($(".err", d).textContent = "Tick at least one document.");
      b.disabled = true;
      try { const r = await A.api("POST", `/lead/${l.id}/papers`, { kinds, channel: by }); close(); r.link ? tryLink(l, r.link, by) : toast(`${first(l)} has been asked`, "good"); }
      catch (x) { b.disabled = false; x.gate ? (close(), app.trouble(x)) : ($(".err", d).textContent = x.message); }
    };
  });
}
// Only in a demo office, where a simulated message reaches nobody.
function tryLink(l, link, by) {
  modal(`<h2>${esc(first(l))} has been asked</h2><p>In a real office this ${CH[by]} message carries a private link that works once, and nobody here ever sees it. ${CH[by]} is simulated in this demo, so you can open the link yourself and be ${esc(first(l))}.</p><a class="btn main wide" href="${esc(link)}" target="_blank" rel="noopener" data-x>Open the student’s page</a>`);
}

// ---------- looking at one ----------
// Drawn on a canvas together with who is looking, on which computer and when, so that a photo of the screen says who took it.
export async function view(l, kind, app) {
  let r; try { r = await A.api("POST", `/lead/${l.id}/view`, { kind }); } catch (e) { return e.gate ? app.trouble(e) : toast(e.message, "bad"); }
  const now = () => app.S.leads.find((x) => x.id === l.id) || l, state = papersOf(now()).find((p) => p.kind === kind)?.s;
  modal(`<div class="seepaper"><h2>${esc(PAPERS[kind])}</h2><p>${esc(l.name)}, sent ${day(r.sent).replace(/^[TY]/, (x) => x.toLowerCase())}</p><div class="sheet1"><canvas role="img" aria-label="${esc(PAPERS[kind])} of ${esc(l.name)}"></canvas></div>
    <p class="fine">${icon("lock")}View only. This look is in the log, and ${esc(first(l))} can see it too.</p>
    <footer class="judge">${state === RIGHT ? `<span class="tag here">${icon("check")}Looks right</span>` : `<button class="btn main" data-ok>${icon("check")}Looks right</button>`}<button class="btn line" data-again>Ask for it again</button></footer>
    <div class="opts why2" hidden role="group" aria-label="What is wrong with it?">${REASONS.map((w) => `<button type="button" data-why="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>`, (d, close) => {
    const c = $("canvas", d), say = async (data, done) => {
      if (!(await app.act(() => A.api("POST", `/lead/${l.id}/paper`, { kind, ...data }), done))) return;
      if (data.ok) { $$("button", d).forEach((b) => (b.disabled = true)); await stamp($(".sheet1", d), "Verified"); }
      close(); if (!data.ok && !now().chat) return askFor(now(), app); // they have no page open with us, so the request has to be sent
      const next = papersOf(now()).find((p) => p.s === SENT && p.kind !== kind); if (next) view(now(), next.kind, app); // straight on to the next one
    };
    c.oncontextmenu = (e) => e.preventDefault();
    paint(c, r).catch(() => toast("This photo could not be opened.", "bad"));
    const ok = $("[data-ok]", d); if (ok) ok.onclick = () => say({ ok: true }, "Checked");
    $("[data-again]", d).onclick = () => { $(".why2", d).hidden = false; $(".why2 button", d).focus(); d.scrollTop = d.scrollHeight; };
    $$("[data-why]", d).forEach((b) => (b.onclick = () => say({ ok: false, why: b.dataset.why }, l.chat ? `${first(l)} has been asked for a new one` : "Noted. Now send the request")));
  });
}
async function paint(c, r) {
  const g = c.getContext("2d");
  if (r.sample) sheet(c, g, r.sample);
  else {
    const pic = await createImageBitmap(new Blob([Uint8Array.from(atob(r.photo), (x) => x.charCodeAt(0))], { type: "image/jpeg" }));
    c.width = pic.width; c.height = pic.height; g.drawImage(pic, 0, 0); pic.close();
  }
  const W = c.width, H = c.height, size = Math.max(15, W / 42), [who, where, ts] = r.by, line = `${who} · ${where} · ${new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.42); g.font = `600 ${size}px sans-serif`; g.textAlign = "center"; g.fillStyle = "rgba(30,60,120,.2)";
  for (let y = -H, k = 0; y < H; y += size * 6.5, k++) for (const x of [-0.72, 0, 0.72]) g.fillText(line, x * W + (k % 2) * W * 0.36, y);
  g.restore();
}
// A sample sheet, drawn from sample marks. It carries no board's name and says what it is.
function sheet(c, g, s) {
  const W = (c.width = 900), row = 62, card = !s.rows, H = (c.height = card ? 580 : 470 + s.rows.length * row), text = (t, x, y, font = "400 24px sans-serif", tone = "#1c2440", align = "left") => { g.font = font; g.fillStyle = tone; g.textAlign = align; g.fillText(t, x, y); };
  g.fillStyle = "#fbfbf8"; g.fillRect(0, 0, W, H); g.strokeStyle = "#9aa3bd"; g.lineWidth = 3; g.strokeRect(26, 26, W - 52, H - 52);
  text("SAMPLE DOCUMENT, FOR ILLUSTRATIVE PURPOSES ONLY", W / 2, 72, "600 19px sans-serif", "#a33a3a", "center");
  if (card) {
    g.fillStyle = "#dfe4ee"; g.fillRect(70, 150, 230, 290); g.fillStyle = "#aab4c8"; g.beginPath(); g.arc(185, 255, 54, 0, 7); g.fill(); g.beginPath(); g.ellipse(185, 440, 96, 96, 0, Math.PI, 0); g.fill();
    text(s.level === "Photo" ? "Passport photo" : "Identity card", 350, 190, "600 36px sans-serif"); text("Name", 350, 250, "400 20px sans-serif", "#66708c"); text(s.name, 350, 284, "600 28px sans-serif");
    if (s.last) { text("Year of birth", 350, 336, "400 20px sans-serif", "#66708c"); text(String(s.born), 350, 370, "600 28px sans-serif"); g.fillStyle = "#15171f"; g.fillRect(350, 408, 236, 36); text(s.last, 604, 437, "600 32px sans-serif"); text("The first 8 digits were covered by the student", 350, 482, "400 19px sans-serif", "#66708c"); }
    return;
  }
  text("Statement of marks", W / 2, 132, "600 38px sans-serif", undefined, "center"); text(`${s.level}, ${s.year}`, W / 2, 172, "400 25px sans-serif", "#4c5673", "center");
  text("Name of the student", 80, 232, "400 20px sans-serif", "#66708c"); text(s.name, 80, 266, "600 28px sans-serif");
  g.fillStyle = "#e9ecf4"; g.fillRect(80, 300, W - 160, 50); text("Subject", 104, 333, "600 22px sans-serif"); text("Marks out of 100", W - 104, 333, "600 22px sans-serif", undefined, "right");
  s.rows.forEach(([name, n], i) => { const y = 350 + i * row; g.fillStyle = "#d9deea"; g.fillRect(80, y + row - 2, W - 160, 2); text(name, 104, y + 39); text(String(n), W - 104, y + 39, "600 25px sans-serif", undefined, "right"); });
  const y = 350 + s.rows.length * row + 48; text("Average", 104, y, "600 25px sans-serif"); text((s.rows.reduce((a, [, n]) => a + n, 0) / s.rows.length).toFixed(1) + "%", W - 104, y, "600 27px sans-serif", undefined, "right");
}
