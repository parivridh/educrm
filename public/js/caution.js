// A small caution sign beside anything that looks like a real person's details. Pressing it says what the details are.
import { icon } from "./ui.js";
const SAY = {
  data: "<b>For illustrative purposes only.</b> Names, roll numbers and messages here are sample data.",
  manager: "<b>For illustrative purposes only.</b> This manager view uses sample data. In the final product, only authorised managers can open it, on registered office devices.",
};
export const caution = (kind = "data") => `<button type="button" class="cau" data-say="${kind}" aria-expanded="false" aria-label="About the details shown here">${icon("warn")}</button>`;

let open = null, tip = null;
const shut = () => { tip?.remove(); open?.setAttribute("aria-expanded", "false"); open = tip = null; };
document.addEventListener("click", (e) => {
  const b = e.target.closest?.(".cau"), same = b === open; if (tip?.contains(e.target)) return; shut(); if (!b || same) return;
  e.preventDefault(); e.stopPropagation();
  tip = document.createElement("div"); tip.className = "cau-tip"; tip.setAttribute("role", "status"); tip.innerHTML = SAY[b.dataset.say] || SAY.data; document.body.append(tip);
  const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + "px"; tip.style.top = (r.bottom + h + 12 > innerHeight ? r.top - h - 8 : r.bottom + 8) + "px";
  open = b; b.setAttribute("aria-expanded", "true");
}, true);
addEventListener("keydown", (e) => { if (e.key === "Escape" && tip) { const b = open; shut(); b.focus(); } });
addEventListener("scroll", shut, { passive: true, capture: true });
