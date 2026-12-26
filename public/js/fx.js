// A finishing touch: a send button that throws its plane. Decoration only.
import { calm } from "./ui.js";

export function start() {
  if (calm) return;
  document.addEventListener("submit", (e) => {
    const plane = e.target.id === "composer" && e.target.querySelector("textarea").value.trim() && e.target.querySelector(".send .i");
    plane && plane.animate([{ transform: "none", opacity: 1 }, { transform: "translate(24px,-24px) scale(.5)", opacity: 0, offset: 0.45 }, { transform: "translate(-20px,20px) scale(.5)", opacity: 0, offset: 0.55 }, { transform: "none", opacity: 1 }], { duration: 620, easing: "cubic-bezier(.4,0,.2,1)" });
  }, true);
}
