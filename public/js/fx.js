// Finishing touches, all our own code: selectors that slide, boxes for the PIN and a send button that throws its plane. Decoration only.
import { $$, calm } from "./ui.js";

// A highlight that slides to whatever is chosen, in the tabs and in the "send by" row.
function slide(box, chosen) {
  let t = box.querySelector(":scope > .thumb");
  if (!t) { t = document.createElement("i"); t.className = "thumb"; t.setAttribute("aria-hidden", "true"); box.prepend(t); requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("go"))); }
  if (!chosen?.offsetWidth) { t.style.opacity = 0; return; }
  t.style.opacity = 1; t.style.width = chosen.offsetWidth + "px"; t.style.height = chosen.offsetHeight + "px";
  t.style.transform = `translate(${chosen.offsetLeft}px, ${chosen.offsetTop}px)`;
}
function slots(input) {
  if (input.parentElement.classList.contains("slots")) return;
  const box = document.createElement("span"); box.className = "slots";
  input.before(box); box.innerHTML = "<i></i>".repeat(6); box.append(input);
  const fill = () => $$("i", box).forEach((b, i) => { b.classList.toggle("on", i < input.value.length); b.classList.toggle("cur", i === Math.min(5, input.value.length)); });
  input.addEventListener("input", fill); requestAnimationFrame(fill);
}
function dress() {
  $$(".bar nav").forEach((n) => slide(n, n.querySelector("[aria-current=page]")));
  $$(".chs").forEach((n) => slide(n, n.querySelector("input:checked")?.closest("label")));
  $$(".pin #pin").forEach(slots);
}

export function start() {
  let due = 0;
  const soon = () => (due ||= requestAnimationFrame(() => { due = 0; dress(); }));
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-current"] });
  document.addEventListener("change", soon, true); addEventListener("resize", soon); document.fonts?.ready.then(soon); soon();
  if (calm) return;
  document.addEventListener("submit", (e) => {
    const plane = e.target.id === "composer" && e.target.querySelector("textarea").value.trim() && e.target.querySelector(".send .i");
    plane && plane.animate([{ transform: "none", opacity: 1 }, { transform: "translate(24px,-24px) scale(.5)", opacity: 0, offset: 0.45 }, { transform: "translate(-20px,20px) scale(.5)", opacity: 0, offset: 0.55 }, { transform: "none", opacity: 1 }], { duration: 620, easing: "cubic-bezier(.4,0,.2,1)" });
  }, true);
}
