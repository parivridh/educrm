// Finishing touches, all our own code: boxes for the PIN and a send button that throws its plane. Decoration only.
import { $$, calm } from "./ui.js";

function slots(input) {
  if (input.parentElement.classList.contains("slots")) return;
  const box = document.createElement("span"); box.className = "slots";
  input.before(box); box.innerHTML = "<i></i>".repeat(6); box.append(input);
  const fill = () => $$("i", box).forEach((b, i) => { b.classList.toggle("on", i < input.value.length); b.classList.toggle("cur", i === Math.min(5, input.value.length)); });
  input.addEventListener("input", fill); requestAnimationFrame(fill);
}
const dress = () => $$(".pin #pin").forEach(slots);

export function start() {
  let due = 0;
  const soon = () => (due ||= requestAnimationFrame(() => { due = 0; dress(); }));
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
  soon();
  if (calm) return;
  document.addEventListener("submit", (e) => {
    const plane = e.target.id === "composer" && e.target.querySelector("textarea").value.trim() && e.target.querySelector(".send .i");
    plane && plane.animate([{ transform: "none", opacity: 1 }, { transform: "translate(24px,-24px) scale(.5)", opacity: 0, offset: 0.45 }, { transform: "translate(-20px,20px) scale(.5)", opacity: 0, offset: 0.55 }, { transform: "none", opacity: 1 }], { duration: 620, easing: "cubic-bezier(.4,0,.2,1)" });
  }, true);
}
