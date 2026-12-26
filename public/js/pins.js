// Where students come from: pins placed by latitude and longitude, gathered when they sit close together,
// with a card for each town. Counts only: no names and no numbers are used.
import { $, $$, esc } from "./ui.js";
const AT = { Bengaluru: [12.97, 77.59], Mysuru: [12.3, 76.64], Kochi: [9.93, 76.27], Chennai: [13.08, 80.27], Hyderabad: [17.39, 78.49], Pune: [18.52, 73.86], Lucknow: [26.85, 80.95], Jaipur: [26.91, 75.79], Hubballi: [15.36, 75.12], Coimbatore: [11.02, 76.96] };
let inside = null, chosen = null; // kept, because the screen is redrawn whenever anything changes
const tally = (list, of) => Object.entries(list.reduce((t, x) => ((t[of(x)] = (t[of(x)] || 0) + 1), t), {})).sort((a, b) => b[1] - a[1]);

export function pins(host, leads, staff) {
  const towns = tally(leads.filter((l) => AT[l.city]), (l) => l.city).map(([name, n]) => ({ name, n, who: leads.filter((l) => l.city === name), at: AT[name] }));
  const other = leads.length - towns.reduce((s, t) => s + t.n, 0);
  if (!towns.length) { host.innerHTML = `<p class="fine">No towns on record yet.</p>`; return; }
  if (!towns.some((t) => t.name === chosen)) chosen = towns[0].name;
  host.innerHTML = `<div class="pinwrap"><div class="pinmap"><canvas></canvas>${towns.map((t) => `<button class="mpin" data-town="${t.name}"><b></b><span></span></button>`).join("")}<button class="btn line pinback">All towns</button></div><aside class="pcard"></aside></div>`;
  const map = $(".pinmap", host), canvas = $("canvas", map);

  function card() {
    const t = towns.find((x) => x.name === chosen), enrolled = t.who.filter((l) => l.stage === "Enrolled").length, courses = tally(t.who, (l) => l.course), people = tally(t.who, (l) => staff.find((s) => s.id === l.owner)?.name || "Nobody yet");
    $(".pcard", host).innerHTML = `<h4>${esc(t.name)}</h4><p><b>${t.n}</b> ${t.n === 1 ? "student" : "students"}, <b>${enrolled}</b> enrolled</p><div class="hbars">${courses.slice(0, 4).map(([c, k]) => `<div><span>${esc(c)}</span><b><i style="width:${(k / courses[0][1]) * 100}%"></i></b><em>${k}</em></div>`).join("")}</div><p class="fine">Looked after by ${people.slice(0, 3).map(([n]) => esc(n)).join(", ")}.</p>${other ? `<p class="fine">${other} more gave another town or none.</p>` : ""}`;
    $$(".mpin", map).forEach((b) => b.classList.toggle("on", b.dataset.town === chosen));
  }
  function place() {
    const W = map.clientWidth, H = map.clientHeight; if (!W) return;
    const shown = inside ? towns.filter((t) => inside.includes(t.name)) : towns;
    const lat = shown.map((t) => t.at[0]), lon = shown.map((t) => t.at[1]), wide = Math.max(1.2, (Math.max(...lon) - Math.min(...lon)) * 0.95), tall = Math.max(1.2, Math.max(...lat) - Math.min(...lat));
    const k = Math.min((W - 130) / wide, (H - 100) / tall), mx = (Math.max(...lon) + Math.min(...lon)) / 2, my = (Math.max(...lat) + Math.min(...lat)) / 2;
    const xy = new Map(towns.map((t) => [t.name, [W / 2 + (t.at[1] - mx) * 0.95 * k, H / 2 - (t.at[0] - my) * k]]));
    const groups = [];
    for (const t of towns) { const [x, y] = xy.get(t.name), g = groups.find((q) => Math.hypot(q.x - x, q.y - y) < 58); if (g) g.towns.push(t); else groups.push({ x, y, towns: [t] }); }
    for (const g of groups) g.towns.forEach((t, i) => {
      const b = $(`[data-town="${t.name}"]`, map), many = g.towns.length > 1, total = g.towns.reduce((s, q) => s + q.n, 0);
      b.style.left = g.x + "px"; b.style.top = g.y + "px"; b.classList.toggle("under", i > 0); b.tabIndex = i ? -1 : 0;
      $("b", b).textContent = many ? total : t.n; $("span", b).textContent = many ? `${t.name} +${g.towns.length - 1}` : t.name;
      b.setAttribute("aria-label", many ? `${g.towns.length} towns around ${t.name}, ${total} students. Zoom in` : `${t.name}, ${t.n} students`);
      b.classList.toggle("many", many);
      b.onclick = () => { if (many) { inside = g.towns.map((q) => q.name); chosen = t.name; place(); } else chosen = t.name; card(); };
    });
    $(".pinback", map).hidden = !inside;
    // the ground is a field of dots that grow where more students come from
    const d = Math.min(devicePixelRatio || 1, 2), g = canvas.getContext("2d");
    canvas.width = W * d; canvas.height = H * d; g.scale(d, d);
    for (let y = 9; y < H; y += 13) for (let x = 9; x < W; x += 13) {
      let heat = 0; for (const t of towns) { const [tx, ty] = xy.get(t.name); heat += t.n * Math.exp(-((tx - x) ** 2 + (ty - y) ** 2) / 2600); }
      const v = Math.min(1, heat / (towns[0].n * 1.5));
      g.fillStyle = v > 0.5 ? "#4fd9d2" : v > 0.18 ? "#7c6cf0" : "rgba(176,172,230,.2)"; g.beginPath(); g.arc(x, y, 1.1 + v * 3.4, 0, 6.283); g.fill();
    }
  }
  $(".pinback", map).onclick = () => { inside = null; place(); };
  place(); card(); requestAnimationFrame(() => map.classList.add("go"));
  new ResizeObserver(() => map.isConnected && place()).observe(map);
}
