// Where students come from: a dotted map of India, each town marked by its landmark, with planes flying in to
// the campus. Counts only: no names and no numbers are used. The outline and the little drawings are our own.
import { $, $$, esc, calm } from "./ui.js";

const CAMPUS = "Bengaluru";
// Town: latitude, longitude, where its label sits on the drawing, landmark, and the landmark's drawing (24 by 24).
const TOWNS = {
  Bengaluru: [12.97, 77.59, [352, 404], "Vidhana Soudha", "M3 21h18M5 21v-7h14v7M8 21v-7M12 21v-7M16 21v-7M4 14h16M8 14v-2a4 4 0 0 1 8 0v2M12 8V4h3l-3 2"],
  Mysuru: [12.3, 76.64, [-22, 448], "Mysore Palace", "M3 21h18M4 21v-8h16v8M9 21v-4a3 3 0 0 1 6 0v4M6 13v-3a1.5 1.5 0 0 1 3 0v3M15 13v-3a1.5 1.5 0 0 1 3 0v3M10 13v-3c0-2 2-3 2-5 0 2 2 3 2 5v3"],
  Kochi: [9.93, 76.27, [22, 522], "Chinese fishing nets", "M5 18L14 4l7 9-12 2zM14 4v10M17.5 8.5L11 15M3 21c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0"],
  Chennai: [13.08, 80.27, [334, 468], "Marina lighthouse", "M7 21h10M9 21l1.5-12h3L15 21M9.5 9h5M10 9V6h4v3M12 6V3M3 7l4 1M21 7l-4 1M10 13h4M9.6 17h4.8"],
  Hyderabad: [17.39, 78.49, [330, 334], "Charminar", "M4 21V5M20 21V5M4 5V3M20 5V3M6 21V10h12v11M9 21v-5a3 3 0 0 1 6 0v5M6 13h12M8 10V8M12 10V7M16 10V8"],
  Pune: [18.52, 73.86, [-34, 318], "Shaniwar Wada", "M3 21h18M5 21V9M19 21V9M5 9V6h2v2h2V6h2v2h2V6h2v2h2V6h2v3zM9 21v-5a3 3 0 0 1 6 0v5"],
  Lucknow: [26.85, 80.95, [262, 70], "Rumi Darwaza", "M3 21h18M5 21v-8a7 7 0 0 1 14 0v8M9 21v-7a3 3 0 0 1 6 0v7M12 6V3M8 7.5L6.5 5M16 7.5L17.5 5"],
  Jaipur: [26.91, 75.79, [-28, 150], "Hawa Mahal", "M3 21h18M4 21v-6h16v6M6 15v-4h12v4M8 11V7h8v4M10 7c0-2 2-2 2-4 0 2 2 2 2 4M7 18h.1M12 18h.1M17 18h.1M10 13h.1M14 13h.1"],
  Hubballi: [15.36, 75.12, [-24, 384], "Unkal temple", "M4 21h16M6 21v-5h12v5M8 16l1-5h6l1 5M10 11l.8-4h2.4l.8 4M12 7V3h3M10.5 21v-3h3v3"],
  Coimbatore: [11.02, 76.96, [296, 534], "Western Ghats", "M2 20h20M3 20l6-10 4 6 3-4 5 8M7.5 12.5l1.5 1 1.5-1M17 4.5a2 2 0 1 0 .1 0"],
};
// India's outline as longitude and latitude, following the official boundary.
const INDIA = "68.2,23.6 68.4,23.2 69,22.9 69.7,22.75 70.3,22.95 70.2,22.6 69.1,22.4 68.95,22.25 69.6,21.65 70.1,21.1 70.9,20.7 71.6,20.9 72.2,21.2 72.2,21.7 72.6,22.2 72.9,22.2 72.6,21.7 72.75,21.2 72.75,20 72.8,19.1 72.9,18.6 73.05,18 73.3,17 73.5,16.1 73.8,15.5 74.1,14.8 74.45,14.2 74.7,13.35 74.85,12.87 75.35,12 75.8,11.25 76.2,10.2 76.3,9.5 76.6,8.9 77,8.35 77.55,8.08 78.15,8.45 78.15,8.8 78.9,9.25 79.35,9.28 79,9.55 79.3,10.3 79.85,10.3 79.85,11 79.8,11.9 80.15,12.6 80.3,13.1 80.2,13.6 80.1,14.4 80.1,15.1 80.6,15.85 81.2,16 81.6,16.35 82.3,16.6 82.35,17.1 83.2,17.65 84.1,18.3 84.9,19.25 85.85,19.8 86.4,20 86.8,20.35 86.95,20.75 86.9,21.45 87.5,21.65 88.1,21.6 88.9,21.65 89,22 88.95,22.65 88.75,23.2 88.65,23.65 88.75,24.2 88.05,24.5 88.1,24.9 88.45,25.2 88.95,25.2 88.8,25.55 88.3,25.8 88.1,26.1 88.4,26.6 88.75,26.35 89.35,26.1 89.85,25.9 89.85,25.3 90.4,25.15 91.2,25.2 92,25.15 92.4,24.95 92.25,24.35 91.9,24.35 91.4,24.1 91.15,23.65 91.35,23.05 91.6,22.95 91.95,23.7 92.3,23.65 92.35,22.9 92.6,22.1 93,22.2 93.1,22.7 93.35,23.1 93.3,24.05 94.15,23.9 94.55,24.7 94.7,25.2 95.15,26.05 95.45,26.65 96.2,27.25 97,27.1 97.4,27.95 97.35,28.25 96.6,28.45 96.3,29.05 95.4,29.05 94.65,29.3 93.95,28.7 93.3,28.6 92.65,27.95 91.65,27.75 91.6,27.5 92.1,26.85 91.5,26.8 90.2,26.75 88.85,26.95 88.9,27.3 88.65,28.1 88.1,27.9 88,27 88.1,26.45 87.3,26.35 86.7,26.45 85.85,26.6 85.2,26.85 84.6,27.05 84.1,27.5 83.3,27.35 82.7,27.7 82.1,27.9 81.2,28.35 80.05,28.85 80.25,29.3 80.4,29.75 81,30.25 80.2,30.6 79.6,30.95 79,31.1 78.75,31.35 78.75,31.95 78.4,32.55 79.25,32.5 79.3,33 78.75,33.65 79.15,34 79.55,34.45 80.25,35.5 79.9,35.9 79,36 77.9,35.5 77.8,35.95 76.8,35.65 76.1,35.8 75.9,36.6 75.4,36.95 74.6,37.05 73.75,36.9 72.6,36.85 72.5,36.2 73.1,35.95 73.7,35.6 73.95,35.15 73.6,34.8 73.45,34.35 73.7,33.9 73.6,33.35 74.05,32.85 74.65,32.5 75.35,32.3 74.65,31.95 74.5,31.45 74.55,31.05 73.95,30.45 73.9,29.95 73.4,29.95 72.95,29.05 72.35,28.8 71.9,27.95 70.75,27.7 70.1,28 69.55,27.2 69.5,26.75 70.15,26.5 70.1,25.7 70.65,25.65 70.65,24.65 71.1,24.4 70.1,24.3 68.75,24.3 68.75,23.95"
  .split(" ").map((p) => p.split(",").map(Number));
const ISLANDS = [[92.9, 13.3], [92.75, 12.5], [92.7, 11.7], [92.55, 10.7], [92.75, 9.15], [93.5, 8], [93.8, 7.1], [72.2, 11.7], [72.65, 10.6], [73.05, 8.3]];

const X = (lon) => (lon - 68) * 16.7, Y = (lat) => (37.2 - lat) * 18;
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(h)) / 10) * 10; };
const inIndia = (lon, lat) => INDIA.reduce((inside, [ax, ay], i) => { const [bx, by] = INDIA[(i || INDIA.length) - 1]; return ay > lat !== by > lat && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax ? !inside : inside; }, false);
const FIELD = (() => { const d = []; for (let lat = 6.8, row = 0; lat < 37.2; lat += 0.55, row++) for (let lon = 68.2 + (row % 2) * 0.3; lon < 97.5; lon += 0.6) if (inIndia(lon, lat)) d.push([X(lon), Y(lat)]); return d.concat(ISLANDS.map(([a, b]) => [X(a), Y(b)])); })();
const PLANE = "M10 0L-1 1.8-5 8h-2l1.6-6.4-4-.4L-11 4h-1.4l.8-4-.8-4H-11l1.6 2.8 4-.4L-7-8h2l4 6.2z";

let chosen = null, drawn = false; // kept, because the screen is redrawn whenever anything changes
const tally = (list, of) => Object.entries(list.reduce((t, x) => ((t[of(x)] = (t[of(x)] || 0) + 1), t), {})).sort((a, b) => b[1] - a[1]);
const art = (d, size) => `<path class="art" d="${d}" transform="translate(${-size / 2} ${-size / 2}) scale(${size / 24})"/>`;
const many = (n) => `${n} ${n === 1 ? "student" : "students"}`;

export function pins(host, leads, staff) {
  const towns = tally(leads.filter((l) => TOWNS[l.city]), (l) => l.city).map(([name, n]) => {
    const [lat, lon, label, landmark, d] = TOWNS[name], who = leads.filter((l) => l.city === name);
    return { name, n, who, lat, lon, label, landmark, d, x: X(lon), y: Y(lat), in: who.filter((l) => l.stage === "Enrolled").length, km: km([lat, lon], TOWNS[CAMPUS]) };
  });
  const other = leads.length - towns.reduce((s, t) => s + t.n, 0);
  if (!towns.length) { host.innerHTML = `<p class="fine">No towns on record yet.</p>`; return; }
  if (!towns.some((t) => t.name === chosen)) chosen = (towns.find((t) => t.name !== CAMPUS) || towns[0]).name;
  const home = { x: X(TOWNS[CAMPUS][1]), y: Y(TOWNS[CAMPUS][0]) }, most = towns[0].n, far = towns.reduce((a, t) => (t.km > a.km ? t : a));

  // One curved flight path from each town to the campus, always bowing upwards.
  const flights = towns.filter((t) => t.name !== CAMPUS).map((t) => {
    const dx = home.x - t.x, dy = home.y - t.y, len = Math.hypot(dx, dy), bow = Math.max(22, len * 0.24), side = dx < 0 ? -1 : 1;
    return { town: t.name, from: [t.x, t.y], via: [(t.x + home.x) / 2 + (dy / len) * bow * side, (t.y + home.y) / 2 - (dx / len) * bow * side], to: [home.x, home.y], dur: 3.2 + len / 70, planes: Math.min(3, Math.ceil(t.n / 3)) };
  });
  const dots = FIELD.map(([x, y]) => {
    const heat = Math.min(1, towns.reduce((s, t) => s + t.n * Math.exp(-((t.x - x) ** 2 + (t.y - y) ** 2) / 900), 0) / most);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.1 + heat * 2.2).toFixed(1)}" ${heat > 0.35 ? 'class="hot"' : heat > 0.08 ? 'class="warm"' : ""}/>`;
  }).join("");
  const badge = (t) => {
    const [lx, ly] = t.label, left = lx < 60, ring = 2 * Math.PI * 21, share = t.in / t.n, tx = left ? -29 : 29;
    return `<g class="town${t.name === CAMPUS ? " campus" : ""}" data-town="${t.name}" role="button" tabindex="0" aria-label="${t.name}, ${many(t.n)}, ${t.in} enrolled. Landmark: ${t.landmark}">
      <path class="lead-line" d="M${lx + (left ? 22 : -22)} ${ly}L${t.x} ${t.y}"/><circle class="ping" cx="${t.x}" cy="${t.y}" r="${5 + (t.n / most) * 6}"/><circle class="spot" cx="${t.x}" cy="${t.y}" r="${3 + (t.n / most) * 3}"/>
      <g transform="translate(${lx} ${ly})"><rect class="hit" x="${left ? -150 : -24}" y="-26" width="174" height="52" rx="26"/><circle class="disc" r="21"/><circle class="ring" r="21" stroke-dasharray="${(share * ring).toFixed(1)} ${ring.toFixed(1)}" transform="rotate(-90)"/>${art(t.d, 25)}
      <text class="nm" x="${tx}" y="-2" text-anchor="${left ? "end" : "start"}">${t.name}</text><text class="ct" x="${tx}" y="14" text-anchor="${left ? "end" : "start"}">${t.name === CAMPUS ? "Campus · " : ""}${many(t.n)}</text></g></g>`;
  };
  host.innerHTML = `<div class="pinwrap"><div class="imap${drawn ? "" : " first"}">
      <svg viewBox="-170 -14 690 590" role="group" aria-label="Map of India showing where students come from">
        <path class="land" pathLength="1" d="M${INDIA.map(([a, b]) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join("L")}Z"/>
        <g class="field">${dots}</g>
        <g class="routes">${flights.map((f) => `<path data-route="${f.town}" d="M${f.from}Q${f.via} ${f.to}"/>`).join("")}</g>
        ${towns.map(badge).join("")}
        <g class="fleet">${flights.map((f) => `<path class="plane" data-plane="${f.town}" d="${PLANE}"/>`.repeat(f.planes)).join("")}</g>
      </svg>
      <div class="chipsrow">${towns.map((t) => `<button data-pick="${t.name}">${t.name} <b>${t.n}</b></button>`).join("")}</div>
      <p class="key"><span>Planes: students flying in to campus</span><span>Green ring: share enrolled</span></p>
    </div><aside class="pcard"></aside></div>`;
  drawn = true;
  const map = $(".imap", host);

  function card() {
    const t = towns.find((x) => x.name === chosen), courses = tally(t.who, (l) => l.course), people = tally(t.who, (l) => staff.find((s) => s.id === l.owner)?.name || "Nobody yet");
    $(".pcard", host).innerHTML = `<svg class="big" viewBox="-30 -30 60 60" aria-hidden="true"><circle class="disc" r="28"/>${art(t.d, 36)}</svg>
      <h4>${esc(t.name)}</h4><p class="mark-of">${esc(t.landmark)} · ${t.name === CAMPUS ? "home of the campus" : `about ${t.km.toLocaleString("en-IN")} km from campus`}</p>
      <p><b>${t.n}</b> ${t.n === 1 ? "student" : "students"}, <b>${t.in}</b> enrolled</p><div class="hbars">${courses.slice(0, 4).map(([c, k]) => `<div><span>${esc(c)}</span><b><i style="width:${(k / courses[0][1]) * 100}%"></i></b><em>${k}</em></div>`).join("")}</div>
      <p class="fine">Looked after by ${people.slice(0, 3).map(([n]) => esc(n)).join(", ")}.</p><p class="fine">Farthest flyers: ${esc(far.name)}, about ${far.km.toLocaleString("en-IN")} km.${other ? ` ${other} more gave another town or none.` : ""}</p>`;
    $$(".town", map).forEach((g) => g.classList.toggle("on", g.dataset.town === chosen));
    $$("[data-pick]", map).forEach((b) => b.setAttribute("aria-pressed", b.dataset.pick === chosen));
    $$("[data-route],[data-plane]", map).forEach((p) => p.classList.toggle("on", (p.dataset.route || p.dataset.plane) === chosen));
  }
  const pick = (name) => { chosen = name; card(); };
  $$(".town", map).forEach((g) => { g.onclick = () => pick(g.dataset.town); g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(g.dataset.town); } }; });
  $$("[data-pick]", map).forEach((b) => (b.onclick = () => pick(b.dataset.pick)));
  card();

  // The planes follow one shared clock, so a redraw never sends them back to the start.
  const fleet = flights.flatMap((f) => Array.from({ length: f.planes }, (_, i) => ({ f, at: i / f.planes + f.from[0] * 0.013 })));
  const craft = $$(".plane", map);
  const fly = (now) => {
    if (!map.isConnected) return;
    fleet.forEach(({ f, at }, i) => {
      const t = calm ? 0.55 : (now / 1000 / f.dur + at) % 1, u = 1 - t, [a, b, c] = [f.from, f.via, f.to];
      const x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
      const turn = Math.atan2(u * (b[1] - a[1]) + t * (c[1] - b[1]), u * (b[0] - a[0]) + t * (c[0] - b[0])) * 57.3, size = 0.8 + Math.sin(Math.PI * t) * 0.55;
      craft[i].setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(2)})`);
      craft[i].style.opacity = Math.min(1, t * 7, u * 7);
    });
    if (!calm) requestAnimationFrame(fly);
  };
  requestAnimationFrame(fly);
}
