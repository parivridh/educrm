// The test panel of a demo office: one press sends what WhatsApp, a phone company, an email server, an SMS provider or the website's
// chat box would send, and shows each step it goes through. One more press sends a forged one, which must be refused.
import { $, $$, esc, icon, modal, calm, CH } from "./ui.js";
import { topics } from "./insights.js";
import { sound } from "./sound.js";
import * as A from "./api.js";

const TRY = [["whatsapp", "A parent asks about fees"], ["call", "A call comes in, with its transcript"], ["email", "A marksheet arrives by email"], ["sms", "A campus visit is confirmed"], ["chat", "A scholarship question on the website"]];
const wait = (ms) => new Promise((ok) => setTimeout(ok, calm ? 0 : ms));

export function trial({ mail, code, qr, link, at, who, open, log, trouble }) {
  modal(`<h2>Test every channel</h2><p>Each button sends what the real provider would, through the same gateway${who ? `, from ${esc(who)}` : ""}.</p>
    <div class="ty-grid">${TRY.map(([c, t]) => `<button type="button" data-try="${c}">${icon(c)}<span><b>${CH[c]}</b>${t}</span></button>`).join("")}<button type="button" class="bad" data-try="forge">${icon("shield")}<span><b>Forged message</b>Changed on the way, so it must be refused</span></button></div>
    ${mail ? `<section class="ty-mail"><div class="qr">${code(`mailto:${mail}?subject=${encodeURIComponent("A question about admission")}`)}</div><div><h3>${icon("email")}Send a real email</h3><p>Scan this with your phone, or write from your own inbox to:</p><p class="addr"><code>${esc(mail)}</code><button type="button" class="btn line" data-copy>Copy</button></p><p class="ty-wait"><button type="button" class="btn main" data-sent>I have sent it</button><span aria-live="polite">Reply from the CRM and the answer reaches your real inbox.</span></p></div></section>` : ""}
    <ol class="ty-steps" aria-live="polite" hidden></ol>
    <details class="ty-phone"><summary>Use your own phone instead</summary><p>Scan this and send a real enquiry. It lands here within a second.</p><div class="qr">${qr}</div><p class="center"><a class="link" href="${link}" target="_blank" rel="noopener">Open the enquiry page</a></p></details>`, (d, close) => {
    d.classList.add("ty"); if (mail) post(d, { mail, open, close, trouble }); const list = $(".ty-steps", d), all = $$("[data-try]", d);
    all.forEach((b) => (b.onclick = async () => {
      const forge = b.dataset.try === "forge", channel = forge ? "whatsapp" : b.dataset.try;
      all.forEach((x) => { x.disabled = true; x.classList.toggle("on", x === b); });
      try {
        const r = await A.api("POST", "/simulate", { channel, lead: at, forge }), about = topics(r.said || "");
        const steps = r.refused ? [["Arrived at the gateway", `${CH[channel]} webhook`], ["Signature checked", `Expected ${r.found}…, got ${r.seal}…`, "bad"], ["Refused with error 401", "Nothing was read or saved", "bad"], ["Written in the activity log", "The manager can see it", ""]]
          : [["Arrived at the gateway", `${CH[channel]} webhook`], ["Signature checked", `${r.seal}… matches`], ["Student found", `${r.name}, by a scrambled code`], ["Read for meaning", about.length ? `About: ${about.join(", ")}` : "General question"], ["On the timeline", "Every open screen has it now"]];
        list.hidden = false; list.innerHTML = "";
        for (const [h, p, tone] of steps) { if (!d.isConnected) return; list.insertAdjacentHTML("beforeend", `<li class="${tone || "ok"}">${icon(tone === "bad" ? "close" : "check")}<b>${h}</b><span>${esc(p)}</span></li>`); await wait(340); }
        sound(r.refused ? "slam" : "arrive");
        const go = r.refused ? log && ["See it in the log", log] : ["Open the conversation", () => open(r.id)];
        if (go) { list.insertAdjacentHTML("beforeend", `<li class="go"><button type="button" class="btn main">${go[0]}</button></li>`); $(".go .btn", list).onclick = () => { close(); go[1](); }; }
        list.lastElementChild.scrollIntoView({ block: "nearest" });
      } catch (e) { trouble(e); }
      all.forEach((x) => (x.disabled = false));
    }));
  });
}

// Real email. Opening the panel already tells the office who is waiting for it; pressing the button looks in the inbox every few seconds.
function post(d, { mail, open, close, trouble }) {
  const say = $(".ty-wait span", d), b = $("[data-sent]", d), look = () => A.api("POST", "/mail", {});
  look().catch(() => {});
  $("[data-copy]", d).onclick = (e) => navigator.clipboard.writeText(mail).then(() => (e.target.textContent = "Copied"), () => getSelection().selectAllChildren($(".addr code", d)));
  b.onclick = async () => {
    b.disabled = true; say.textContent = "Looking for it. This usually takes a few seconds…"; d.classList.add("looking");
    try {
      for (let i = 0; i < 20 && d.isConnected; i++) {
        const { lead } = await look();
        if (lead) { sound("arrive"); say.textContent = "It is here. The address is hidden, even from you."; b.textContent = "Open it and reply"; b.disabled = false; d.classList.remove("looking"); b.onclick = () => { close(); open(lead); }; return; }
        await new Promise((ok) => setTimeout(ok, 4000));
      }
      say.textContent = "Nothing yet. Check the address, then look again.";
    } catch (e) { trouble(e); }
    b.textContent = "Look again"; b.disabled = false; d.classList.remove("looking");
  };
}
