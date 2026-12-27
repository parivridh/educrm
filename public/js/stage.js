// Both screens side by side, and a guided tour that presses the real buttons in the real app.
import { $, esc, icon, calm } from "./ui.js";
import { sound } from "./sound.js";

export function start(id = location.pathname.split("/")[2], tour = new URLSearchParams(location.search).has("tour")) {
  document.title = "EduCRM, both screens";
  $("#app").innerHTML = `<div class="stage">
    <section><header><a class="nav-brand" href="/" title="Back to the home page"><img src="/icon.svg" alt="" width="20" height="20"><span>EduCRM</span></a><b>Counsellor</b><span>Ananya</span></header><iframe id="left" title="Counsellor's screen" src="/w/${id}?as=ananya" allow="camera; microphone"></iframe></section>
    <section class="dark"><header><b>Manager</b><span>Vikram</span></header><iframe id="right" title="Manager's screen" src="/w/${id}?as=vikram" allow="camera; microphone"></iframe></section>
    <footer id="band"></footer></div>`;
  tour ? play(id) : idle(id);
}
function idle(id) {
  $("#band").innerHTML = `<p>Both screens are live. On the left open <b>Students</b>, press <b>Export</b>, and watch the right.</p><div class="row"><button class="btn line" id="go">${icon("play")}<span>Watch the tour</span></button><a class="btn main" href="/w/${esc(id)}">Use the full app</a></div>`;
  $("#go").onclick = () => play(id);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Stop extends Error {}
let run = 0;

async function play(id) {
  const me = ++run, stage = $(".stage"), band = $("#band"), ghost = document.createElement("i"), shield = document.createElement("div"), phone = document.createElement("aside");
  ghost.className = "ghost"; shield.className = "shield"; stage.append(shield, ghost);
  const frame = (side) => $("iframe#" + side), doc = (side) => frame(side)?.contentDocument, live = () => { if (me !== run) throw new Stop(); };
  const pause = async (ms) => { for (const end = performance.now() + ms; performance.now() < end; await wait(40)) live(); };
  const find = async (side, sel, ms = 9000) => {
    for (const end = performance.now() + ms; performance.now() < end; await wait(60)) { live(); const el = [...(doc(side)?.querySelectorAll(sel) || [])].find((e) => e.getClientRects().length); if (el) return el; }
    throw new Error("Not found: " + sel);
  };
  // Glides the pointer to a real button inside one of the screens, presses it, and shows the press.
  const point = async (side, sel) => {
    const el = await find(side, sel); el.scrollIntoView({ block: "nearest" }); await wait(80);
    const f = frame(side).getBoundingClientRect(), r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    ghost.style.transform = `translate(${f.left - s.left + r.left + Math.min(r.width / 2, 90)}px,${f.top - s.top + r.top + r.height / 2}px)`; ghost.classList.add("on");
    await pause(calm ? 150 : 780); return el;
  };
  const press = async (side, sel) => { const el = await point(side, sel); ghost.classList.remove("hit"); void ghost.offsetWidth; ghost.classList.add("hit"); await wait(130); live(); (el.isConnected ? el : await find(side, sel)).click(); };
  const write = async (side, sel, text, pace = 34) => { const el = await point(side, sel); el.focus({ preventScroll: true }); for (const c of text) { live(); el.value += c; el.scrollLeft = 1e4; el.dispatchEvent(new Event("input", { bubbles: true })); await wait(calm ? 0 : pace); } };
  const until = async (side, sel, text) => { for (const end = performance.now() + 9000; performance.now() < end; await wait(60)) { live(); if ([...(doc(side)?.querySelectorAll(sel) || [])].some((e) => e.textContent.includes(text))) return; } throw new Error("Never saw: " + text); };
  const say = async (n, title, text) => {
    live(); band.dataset.n = n;
    band.innerHTML = `<div class="cap"><b>${esc(title)}</b><p>${esc(text)}</p></div><button class="btn line" id="skip">Try it yourself</button><i class="bar3"><i style="transform:scaleX(${n / STEPS})"></i></i>`;
    $("#skip").onclick = () => finish();
    band.querySelector(".bar3 i").animate([{ transform: `scaleX(${(n - 1) / STEPS})` }, { transform: `scaleX(${n / STEPS})` }], { duration: calm ? 0 : 700, easing: "cubic-bezier(.23,1,.32,1)" });
  };
  const finish = (done) => {
    if (me !== run) return; run++; ghost.remove(); shield.remove(); phone.classList.remove("up"); setTimeout(() => phone.remove(), 700); sound("hush");
    if (!done) return idle(id);
    band.innerHTML = `<div class="cap"><b>Your turn</b><p>Both screens are live. Try to get one phone number out.</p></div><div class="row"><button class="btn line" id="again">Watch again</button><a class="btn main" href="/w/${esc(id)}">Use the full app</a></div>`;
    $("#again").onclick = () => play(id);
  };
  const STEPS = 10, name = "Meera Gowda", number = "12" + String(Date.now()).slice(-8);
  // The student's own page, on a phone, talking to the same office.
  localStorage.removeItem("educrm:me:" + id);
  phone.className = "phone"; phone.innerHTML = `<iframe id="phone" title="The student's phone" src="/e/${esc(id)}"></iframe><span>Meera’s phone</span>`; stage.append(phone);
  try {
    await say(1, "One college, two screens", "Ananya talks to students. Vikram is her manager. Nothing here is a recording.");
    await find("left", ".do", 20000); await find("right", "[data-tab=security]", 20000); await pause(2600);

    await say(2, "A student asks a question", "Meera types her number on her own phone. Remember it.");
    phone.classList.add("up"); await pause(700);
    await write("phone", "[name=name]", name, 16); await write("phone", "[name=phone]", number, 70); await pause(500);
    (await find("phone", "[name=lang]")).value = "Kannada";
    await write("phone", "[name=question]", "Is the hostel included in the fee?", 14); await press("phone", "[name=consent]"); await press("phone", ".form .btn");
    await find("phone", ".stu");

    await say(3, "The number is hidden, even from Ananya", "She was picked because she speaks Kannada. She sees who to answer, never the number.");
    await until("left", ".top1", "Meera"); await pause(1500); await press("left", ".top1 .btn"); await find("left", ".ib-ev"); await pause(3800);

    await say(4, "One tap to answer", "The app suggests a reply. Ananya checks it, sends it, and it lands on Meera’s phone.");
    await press("left", "#suggest button"); await pause(900); await press("left", "#composer .send"); await find("phone", ".b.out"); await pause(2200);

    await say(5, "Typing it in the chat does not help", "Meera sends her number herself. Ananya’s screen still will not show it.");
    await write("phone", "#t", "Thanks! Call me on " + number, 26); await press("phone", "#c .btn.dark"); await until("left", ".ib-ev", "number hidden"); await pause(3000);
    phone.classList.remove("up"); ghost.classList.remove("on"); await pause(500);

    await say(6, "Then she gets greedy", "Ananya tries to give Meera her own number, half of it in words.");
    await write("left", "#text", "Message me on one two three four five 67890", 30); await press("left", "#composer .send");
    await find("right", ".alarm"); await pause(3600); await press("right", "#ack"); await pause(500);

    await say(7, "So she tries to take everything", "One press on Export, and every student would be hers.");
    await pause(900); await press("left", "[data-tab=students]"); await pause(700); await press("left", "#exp"); ghost.classList.remove("on"); await find("left", ".locked"); await find("right", ".alarm");
    await say(7, "Her screen locks and empties", "Nothing left the server. Vikram has her name, her computer and the time."); await pause(4600);

    await say(8, "Only Vikram can let her back in", "Signing in again does not help her.");
    await press("right", "#ack"); await pause(700); await press("right", "[data-unlock]"); await find("left", ".do", 12000); await pause(1800);

    await say(9, "Could someone delete the record?", "Vikram plays the thief, on a copy of the log. He deletes the theft.");
    await press("right", "[data-tab=security]"); await press("right", ".lt [data-part=log]"); await pause(900);
    await press("right", "#cheat"); await pause(500); await press("right", "[data-how=remove]"); ghost.classList.remove("on"); await until("right", "#cv", "Caught"); await pause(2800);
    (await find("right", ".modal .x")).click();

    await say(10, "Do not take our word for it", "Thirteen real attacks, sent to this office right now.");
    await press("right", ".lt [data-part=overview]");
    await press("right", "#drill"); ghost.classList.remove("on"); await find("right", "#dl", 25000); await pause(1500);
    finish(true);
  } catch (e) { if (!(e instanceof Stop)) { console.warn(e.message); finish(true); } }
}
