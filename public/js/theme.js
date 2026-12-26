// The Night / Quartz White switch. It runs before the page paints, and remembers the choice.
const root = document.documentElement, meta = document.querySelector("meta[name=theme-color]");
const read = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
function set(t) {
  root.dataset.theme = t; meta?.setAttribute("content", t === "quartz" ? "#f3f2f7" : "#08080d");
  for (const b of document.querySelectorAll(".theme")) label(b);
}
const label = (b) => { const t = root.dataset.theme === "quartz" ? "Night" : "Quartz white"; b.innerHTML = "<i></i>" + t; b.setAttribute("aria-label", "Switch to " + t + " theme"); };
function place() {
  const box = document.querySelector(".bar .tools, .home-top");
  if (!box || box.querySelector(".theme")) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "theme"; label(b);
  b.onclick = () => { const t = root.dataset.theme === "quartz" ? "night" : "quartz"; try { localStorage.setItem("theme", t); } catch { /* private window */ } set(t); };
  box.prepend(b);
  if (box.classList.contains("home-top")) box.append(b);
}
set(read() === "night" ? "night" : "quartz"); // Quartz White is the main theme
addEventListener("storage", (e) => e.key === "theme" && set(e.newValue === "night" ? "night" : "quartz"));
document.addEventListener("DOMContentLoaded", () => { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); place(); });
