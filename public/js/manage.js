// The manager's own jobs: bring in an old list, add people, and close an account when someone leaves.
import { $, $$, esc, icon, halo, toast, modal, calm } from "./ui.js";
import { sound } from "./sound.js";
import * as A from "./api.js";
import { read } from "./sheet.js";
import { opened } from "./shield.js";

const ROLE = { counsellor: "Counsellor", lead: "Team lead", finance: "Accounts", manager: "Manager" };
const hide = (p) => (String(p || "").replace(/\D/g, "").length >= 10 ? "number hidden" : "no usable number");
const chips = (name, list) => `<div class="picks">${list.map((x) => `<label><input type="checkbox" name="${name}" value="${esc(x)}"><span>${esc(x)}</span></label>`).join("")}</div>`;
// Made-up students for trying it out: numbers starting with 12 belong to nobody.
function sample() {
  const pick = (t) => { const a = t.split(" "); return a[Math.floor(Math.random() * a.length)]; };
  return { found: ["name", "phone", "email", "course", "lang", "city"], rows: Array.from({ length: 40 }, () => { const n = pick("Asha Bharat Chitra Dinesh Esha Farhan Gauri Harish Indu Jatin Kiran Leela Mohan Nisha Om Priya Ravi Sana Tarun Uma") + " " + pick("Rao Menon Kulkarni Bose Naidu Hegde Thomas Singh Iyer Khan"); return { name: n, phone: "12" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0"), email: n.toLowerCase().replace(" ", ".") + "@example.com", course: pick("BBA B.Com B.Tech BCA MBA B.Sc"), lang: pick("English Hindi Kannada Tamil Malayalam"), city: pick("Mysuru Hubballi Mangaluru Kochi Salem Pune") }; }) };
}

export function bringIn(S, trouble) {
  modal(`<div id="im"><h2>Bring in your old list</h2><p>Lists can come in. They can never go out.</p>
    <label class="drop" id="drop"><input type="file" id="file" accept=".xlsx,.csv,.txt" hidden><b>Drop an Excel or CSV file here</b><span>or choose one. It needs a name and a phone column.</span></label>
    <p class="center"><button class="link" id="try" type="button">Try it with 40 sample students</button></p><p class="err" id="ie" role="alert"></p></div>`, (d, close) => {
    const fail = (e) => ($("#ie", d).textContent = e.message), drop = $("#drop", d);
    const take = async (f) => { if (f) try { ready(await read(f)); } catch (e) { fail(e); } };
    $("#file", d).onchange = (e) => take(e.target.files[0]); $("#try", d).onclick = () => ready(sample());
    for (const [t, on] of [["dragover", 1], ["dragleave", 0], ["drop", 0]]) drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.toggle("over", !!on); if (t === "drop") take(e.dataTransfer.files[0]); });
    const ready = ({ rows, found }) => {
      const n = rows.length; if (!n) return fail(new Error("There are no students in this file."));
      const names = { name: "name", phone: "phone", email: "email", course: "course", lang: "language", city: "city" };
      $("#im", d).innerHTML = `<h2>${n} student${n === 1 ? "" : "s"} found</h2><p>We found the ${found.map((f) => names[f]).join(", ").replace(/, ([^,]*)$/, " and $1")}. Numbers are already hidden here.</p>
        <ul class="plain peek">${rows.slice(0, 4).map((r) => `<li><span><b>${esc(r.name || "No name")}</b><em>${esc([hide(r.phone), r.course, r.lang, r.city].filter(Boolean).join(", "))}</em></span></li>`).join("")}</ul>${n > 4 ? `<p class="fine">and ${n - 4} more. Each one goes to the counsellor who fits best, with follow-ups spread over five days.</p>` : ""}
        <label class="tick"><input type="checkbox" id="ok"><span>These students agreed to be contacted about admission.</span></label><button class="btn main wide" id="go" disabled>Bring them in</button><p class="err" id="ie" role="alert"></p>`;
      $("#ok", d).onchange = (e) => ($("#go", d).disabled = !e.target.checked);
      $("#go", d).onclick = () => send(rows);
    };
    const send = async (rows) => {
      const n = rows.length, sum = { added: 0, known: 0, bad: 0 };
      $("#im", d).innerHTML = `<div class="intake"><div class="in-art">${halo(260)}<b id="ic">0</b></div><p id="iw" role="status">Encrypting and sharing out ${n} students…</p><i class="bar3"><i id="ib" style="transform:scaleX(0)"></i></i></div>`;
      try {
        for (let i = 0; i < n; i += 50) {
          const r = await A.api("POST", "/import", { consent: true, rows: rows.slice(i, i + 50) });
          for (const k in sum) sum[k] += r[k];
          $("#ic", d).textContent = sum.added; $("#ib", d).style.transform = `scaleX(${Math.min(1, (i + 50) / n)})`; sound("tick");
          if (!calm) await new Promise((ok) => setTimeout(ok, 260));
        }
      } catch (e) { if (e.gate) { close(); return trouble(e); } $("#iw", d).textContent = `${sum.added} came in before it stopped. ${e.message}`; return; }
      rows.length = 0; sound("win");
      $(".intake", d).classList.add("done");
      $("#iw", d).innerHTML = `<b>${sum.added} students are safe inside.</b> ${[sum.known && `${sum.known} ${sum.known === 1 ? "was" : "were"} already here.`, sum.bad && `${sum.bad} had no usable number.`].filter(Boolean).join(" ")} Now delete the old file from your computer. From here the numbers can be used, but not copied.`;
      $("#im", d).insertAdjacentHTML("beforeend", `<button class="btn main wide" data-x>Done</button>`);
    };
  });
}

export function addPerson(S) {
  modal(`<h2>Add a person</h2><p>Another seat costs ₹0.</p><form class="form"><label>Name<input name="name" required maxlength="40" autocomplete="off"></label>
    <label>Role<select name="role">${Object.entries(ROLE).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
    <div id="fit"><fieldset><legend>Speaks</legend>${chips("langs", S.langs)}</fieldset><fieldset><legend>Handles</legend>${chips("focus", S.courses)}</fieldset></div>
    <label>First PIN, 6 digits<input name="pin" required inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="off"></label>
    <button class="btn main wide">Add them</button><p class="err" role="alert"></p></form>`, (d, close) => {
    const f = $("form", d); f.role.onchange = () => ($("#fit", d).hidden = f.role.value !== "counsellor");
    f.onsubmit = async (e) => { e.preventDefault(); const v = new FormData(f); try { const r = await A.api("POST", "/staff", { name: v.get("name"), role: v.get("role"), pin: v.get("pin"), langs: v.getAll("langs"), focus: v.getAll("focus") }); close(); sound("arrive"); toast(`${r.name} can sign in now, on a registered device.`, "good"); } catch (x) { $(".err", d).textContent = x.message; } };
  });
}

export function person(S, id, app) {
  const u = S.staff.find((s) => s.id === id), n = S.leads.filter((l) => l.owner === id).length, first = u.name.split(" ")[0];
  modal(`<h2>${esc(u.name)}</h2><p>${ROLE[u.role]}${u.role === "counsellor" ? `. ${esc([...u.langs, ...u.focus].join(", "))}` : ""}</p>
    <form class="form pinform"><label>New PIN, 6 digits<input name="pin" required inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="off"></label><button class="btn line">Save PIN</button></form><p class="err" role="alert"></p>${u.app ? `<button class="btn line wide" id="unapp">Lost phone? Switch off their authenticator app</button>` : ""}${["finance"].includes(u.role) ? "" : `<button class="btn line wide" id="looked">Which files did ${esc(first)} open?</button>`}
    ${u.role === "manager" ? "" : `<h3>Only here for a while?</h3><label class="fld1">Last day ${esc(first)} may sign in<input type="date" id="till" value="${u.until || ""}"></label><button class="btn line wide" id="tillgo">Save the last day</button><h3>Need to stop ${esc(first)} right now?</h3><button class="btn line wide" id="lock">Lock ${esc(first)}’s screen</button><button class="btn line wide" id="kick">Sign ${esc(first)} out on every device</button>`}
    ${id === S.me.id ? "" : `<h3>${esc(first)} is leaving?</h3><p>Their account closes this second, on every device. ${n ? `Their ${n} student${n === 1 ? "" : "s"} move to the counsellors who fit best.` : ""} They take nothing with them.</p><button class="btn red wide" id="bye">Close this account</button>`}`, (d, close) => {
    const oops = (x) => ($(".err", d).textContent = x.message);
    $("form", d).onsubmit = async (e) => { e.preventDefault(); try { await A.api("POST", "/unlock", { user: id, pin: e.target.pin.value }); close(); toast(`${first} has a new PIN.`, "good"); } catch (x) { oops(x); } };
    if ($("#lock", d)) $("#lock", d).onclick = async () => { try { await A.api("POST", "/lock", { user: id }); close(); sound("slam"); } catch (x) { oops(x); } };
    if ($("#kick", d)) $("#kick", d).onclick = async () => { try { await A.api("POST", "/signout", { user: id }); close(); toast(`${first} is signed out everywhere.`, "good"); } catch (x) { oops(x); } };
    if ($("#unapp", d)) $("#unapp", d).onclick = async () => { try { await A.api("POST", "/app/off", { user: id }); close(); toast(`${first} signs in without the app now.`, "good"); } catch (x) { oops(x); } };
    if ($("#looked", d)) $("#looked", d).onclick = () => { close(); opened(S, u.name, app); };
    if ($("#tillgo", d)) $("#tillgo", d).onclick = async () => { const day = $("#till", d).value; try { await A.api("POST", "/until", { user: id, day }); close(); toast(day ? `${first}’s access ends after that day.` : `${first} has no end date.`, "good"); } catch (x) { oops(x); } };
    const bye = $("#bye", d); let sure = false;
    if (bye) bye.onclick = async () => {
      if (!sure) { sure = true; bye.textContent = `Yes, close ${first}’s account now`; return; }
      bye.disabled = true;
      try { const r = await A.api("POST", "/leave", { user: id }); close(); sound("slam"); toast(`${first}’s account is closed. ${r.moved} student${r.moved === 1 ? "" : "s"} shared out.`, "good"); } catch (x) { bye.disabled = false; oops(x); }
    };
  });
}
export function myPin() {
  modal(`<h2>Change my PIN</h2><form class="form"><label>Old PIN<input name="old" type="password" required inputmode="numeric" maxlength="6" autocomplete="off"></label><label>New PIN, 6 digits<input name="pin" type="password" required inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="off"></label><button class="btn main wide">Change it</button><p class="err" role="alert"></p></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => { e.preventDefault(); try { await A.api("POST", "/pin", { old: e.target.old.value, pin: e.target.pin.value }); close(); toast("Your PIN is changed.", "good"); } catch (x) { $(".err", d).textContent = x.message; } };
  });
}
