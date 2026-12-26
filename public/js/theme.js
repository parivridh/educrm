// The Night / Day switch, bigger text, and animations off. It runs before the page paints, and remembers the choice.
const root = document.documentElement, meta = document.querySelector("meta[name=theme-color]");
const read = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
const flag = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const comfort = () => { root.toggleAttribute("data-big", flag("big")); root.toggleAttribute("data-still", flag("still")); };
comfort();
addEventListener("comfort", comfort);
function set(t) {
  root.dataset.theme = t; meta?.setAttribute("content", t === "quartz" ? "#f4f5fb" : "#08080d");
  for (const b of document.querySelectorAll(".theme")) label(b);
}
const label = (b) => { const t = root.dataset.theme === "quartz" ? "Night" : "Day"; b.innerHTML = "<i></i>" + t; b.setAttribute("aria-label", "Switch to " + t + " theme"); };
function place() {
  const box = document.querySelector(".bar .tools, .home-top");
  if (!box || box.querySelector(".theme")) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "theme"; label(b);
  b.onclick = () => { const t = root.dataset.theme === "quartz" ? "night" : "quartz"; try { localStorage.setItem("theme", t); } catch { /* private window */ } set(t); };
  box.prepend(b);
  if (box.classList.contains("home-top")) {
    const a = document.createElement("button"); a.type = "button"; a.className = "bigger"; a.textContent = "Aa"; a.setAttribute("aria-label", "Bigger text");
    a.onclick = () => { try { localStorage.setItem("big", flag("big") ? "0" : "1"); } catch { /* private window */ } comfort(); };
    box.append(a, b);
  }
}
set(read() === "night" ? "night" : "quartz"); // Day (data-theme "quartz") is the main look
addEventListener("theme:pick", (e) => { try { localStorage.setItem("theme", e.detail); } catch { /* private window */ } set(e.detail); });
addEventListener("storage", (e) => e.key === "theme" && set(e.newValue === "night" ? "night" : "quartz"));
document.addEventListener("DOMContentLoaded", () => { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); place(); });
