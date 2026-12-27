// The student's side of documents, on their own phone: take a photo, cover what nobody needs to see, send it, and read who opened it.
import { $, $$, esc, icon, toast, modal, clock } from "./ui.js";
import { ASKED, SENT, RIGHT, AGAIN } from "./papers.js";
import * as A from "./api.js";
import { t, language } from "./words.js";

const WIDEST = 1600, MOST = 640000, LOCALE = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };
const date = (ts) => `${new Date(ts).toLocaleDateString(LOCALE[language()], { day: "numeric", month: "short" })}, ${clock(ts)}`;
const name = (kind) => t("p_" + kind);

// One line under the journey bar. It stands out while the college is waiting for something.
export function papersRow(list) {
  const need = list.filter((p) => p.s === ASKED || p.s === AGAIN).length, sent = list.filter((p) => p.s === SENT || p.s === RIGHT).length;
  return `${icon("file")}<b>${t("papers")}</b><span>${need ? t("papersAsk", need) : t("papersOf", sent, list.length)}</span>${icon("arrow")}`;
}
export function openPapers(list, me, changed) {
  const says = (p) => (p.s === SENT ? t("pSent") : p.s === RIGHT ? t("pRight") : p.s === AGAIN ? t("pAgain", t("w_" + p.why) || "") : p.s === ASKED ? t("pAsked") : "");
  modal(`<div class="mp"><h2>${t("papers")}</h2><p>${t("papersP")}</p><ul>${list.map((p) => `<li class="s${p.s ?? ""}"><div><b>${name(p.kind)}</b>${says(p) ? `<span>${p.s === RIGHT ? icon("check") : ""}${esc(says(p))}</span>` : ""}</div>${p.s === RIGHT ? "" : `<label class="btn ${p.s === SENT ? "line" : "main"}">${t(p.s === SENT ? "pSwap" : "pPhoto")}<input type="file" accept="image/*" data-kind="${p.kind}" aria-label="${name(p.kind)}"></label>`}</li>`).join("")}</ul><button class="btn line wide" id="who">${icon("lock")}${t("who")}</button></div>`, (d, close) => {
    $$("[data-kind]", d).forEach((i) => (i.onchange = async () => { const f = i.files[0]; if (!f) return; i.value = ""; if (await cover(f, i.dataset.kind, me)) { close(); openPapers(await changed(), me, changed); } }));
    $("#who", d).onclick = () => who(me);
  });
}

// The photo is made small and turned upright here, on the phone. Whatever a finger paints over is gone before it is sent.
async function cover(file, kind, me) {
  let pic; try { pic = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { toast(t("pNot"), "bad"); return false; }
  const k = Math.min(1, WIDEST / Math.max(pic.width, pic.height)), W = Math.round(pic.width * k), H = Math.round(pic.height * k);
  return new Promise((done) => modal(`<div class="mp cover"><h2>${name(kind)}</h2><p>${t(kind === "id" ? "coverId" : "coverP")}</p><canvas aria-label="${name(kind)}"></canvas><footer><button class="btn line" id="undo" disabled>${t("undo")}</button><button class="btn main" id="go">${icon("lock")}${t("pSend")}</button></footer></div>`, (d, close) => {
    const c = $("canvas", d), g = c.getContext("2d"), lines = []; c.width = W; c.height = H; let on = false;
    const draw = () => { g.drawImage(pic, 0, 0, W, H); g.strokeStyle = g.fillStyle = "#101218"; g.lineCap = g.lineJoin = "round"; g.lineWidth = Math.max(W, H) / 26; for (const l of lines) { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (l.length === 1) g.lineTo(l[0][0] + 0.1, l[0][1]); g.stroke(); } $("#undo", d).disabled = !lines.length; };
    const at = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
    c.onpointerdown = (e) => { on = true; c.setPointerCapture(e.pointerId); lines.push([at(e)]); draw(); };
    c.onpointermove = (e) => { if (on) { lines.at(-1).push(at(e)); draw(); } };
    c.onpointerup = c.onpointercancel = () => (on = false);
    $("#undo", d).onclick = () => { lines.pop(); draw(); };
    d.addEventListener("close", () => done(false));
    $("#go", d).onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        let photo; for (const q of [0.8, 0.65, 0.5, 0.35]) { photo = await new Promise((ok) => c.toBlob(ok, "image/jpeg", q)); if (photo.size < MOST) break; }
        await A.photo(`/me/paper/${kind}`, photo, me()); done(true); close(); toast(t("pDone"), "good");
      } catch (x) { b.disabled = false; toast(x.message, "bad"); }
    };
    draw();
  }));
}

// Everybody in the office who opened this student's file, as the log has it.
async function who(me) {
  let r; try { r = await A.open("GET", "/me/seen", null, me()); } catch (e) { return toast(e.message, "bad"); }
  modal(`<div class="mp"><h2>${t("who")}</h2><p>${t("whoP")}</p>${r.seen.length ? `<ul class="opened">${r.seen.map((x) => `<li><div><b>${esc(x.who)}</b><span>${t("r_" + x.role)}, ${x.kind ? name(x.kind) : t("whole")}</span></div><time>${date(x.ts)}</time><button type="button" data-ts="${x.ts}" title="${t("doubt")}" aria-label="${t("doubt")}">${icon("alert")}</button></li>`).join("")}</ul>` : `<p class="none">${t("nobody")}</p>`}</div>`, (d) => {
    $$("[data-ts]", d).forEach((b) => (b.onclick = () => modal(`<h2>${t("doubt")}</h2><p>${t("doubtP")}</p><button class="btn main wide" id="yes">${t("doubtB")}</button>`, (m, close) => ($("#yes", m).onclick = async () => { try { await A.open("POST", "/me/doubt", { ts: +b.dataset.ts }, me()); close(); b.disabled = true; toast(t("doubtOk"), "good"); } catch (e) { toast(e.message, "bad"); } }))));
  });
}
