// Two drawings for the front page, built from flat shapes standing on an isometric floor: a laptop that locks itself, and a phone
// that opens the door only after every check. Drawn here, so they stay sharp at any size and weigh next to nothing.
const INK = "#0b0d14", C = 0.866, pts = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const poly = (list, fill, more = "") => `<polygon points="${pts(list)}" fill="${fill}" ${more}/>`;
// A board that stands up. `way` is 1 when its foot runs down to the right, and -1 when it runs up. Its thickness goes away from us.
function board(x, y, w, h, deep, way, [front, top, side], inside = "", r = 5) {
  const at = (u, v, b = 0) => [x + u * C + b * C * way, y + u * 0.5 * way + v - b * 0.5], edge = way > 0 ? w : 0;
  return poly([at(0, 0), at(0, 0, deep), at(w, 0, deep), at(w, 0)], top) + poly([at(edge, 0), at(edge, 0, deep), at(edge, h, deep), at(edge, h)], side)
    + `<g transform="matrix(${C} ${0.5 * way} 0 1 ${x} ${y})"><rect width="${w}" height="${h}" rx="${r}" fill="${front}"/>${inside}</g>`;
}
const words = (x, y, t, size = 14, more = "") => `<text x="${x}" y="${y}" font-size="${size}" ${more}>${t}</text>`;
const eyes = (x, y, k = 1) => `<g class="iz-eyes" stroke-width="2.5"><ellipse cx="${x - 15 * k}" cy="${y}" rx="${13 * k}" ry="${15 * k}" fill="#fff"/><ellipse cx="${x + 15 * k}" cy="${y}" rx="${13 * k}" ry="${15 * k}" fill="#fff"/><g fill="${INK}" stroke="none"><circle cx="${x - 13 * k}" cy="${y + 1}" r="${6 * k}"/><circle cx="${x + 17 * k}" cy="${y + 1}" r="${6 * k}"/></g></g>`;
// The padlock at the top of the page has eyes that watch the pointer, and one of them is a machine. It shows when the pointer comes near.
const EYE = [[41, 42], [71, 42]], look = (n, body) => `<g class="iz-pupil" data-eye="${n}">${body}</g>`;
const watcher = () => `<g class="iz-plate"><path d="M57 21l5-5h36l8 8v32l-9 10H68l-11-9z" fill="#aab6d3"/><path d="M84 17v9l8 5M106 44h-9l-5 6v15" fill="none" stroke-width="2"/><g fill="${INK}" stroke="none"><circle cx="98" cy="23" r="2.6"/><circle cx="99" cy="57" r="2.6"/><circle cx="63" cy="22" r="2.2"/></g><path class="iz-lamp" d="M95 33v7" stroke="#ff3b5c" stroke-width="4"/></g>
  <g class="iz-eyes"><g fill="#fff"><ellipse cx="41" cy="42" rx="13" ry="15"/><ellipse cx="71" cy="42" rx="13" ry="15"/></g>${look(0, `<circle cx="41" cy="42" r="6" fill="${INK}" stroke="none"/>`)}${look(1, `<circle class="iz-soft" cx="71" cy="42" r="6" fill="${INK}" stroke="none"/>`)}
    <g class="iz-bot"><ellipse cx="71" cy="42" rx="13" ry="15" fill="#1a0710"/><circle class="iz-ring" cx="71" cy="42" r="10" fill="none" stroke="#ff3b5c" stroke-width="1.6" stroke-dasharray="9 6.7"/>${look(1, `<g stroke="none"><circle cx="71" cy="42" r="9" fill="#ff3b5c" opacity=".3"/><circle cx="71" cy="42" r="5.4" fill="#ff3b5c"/><circle cx="71" cy="42" r="2" fill="#fff"/></g>`)}</g></g>`;
// How far a pupil moves for a pointer that is (x, y) away from its eye: towards it, and never out of the white.
export const aim = (x, y, far = 60, rx = 5.5, ry = 7.5) => { const d = Math.hypot(x, y), k = d ? Math.min(1, d / far) / d : 0; return [x * k * rx, y * k * ry]; };
// Near is a little further out once it has begun, so that the eye does not flicker on the edge.
export const near = (d, was) => d < (was ? 165 : 130);
export function gaze(svg) {
  const face = svg.querySelector(".iz-face"), pupils = [...svg.querySelectorAll(".iz-pupil")], at = EYE.map(() => [0, 0]), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let p = null, busy = 0;
  const step = () => {
    busy = 0; const m = face.getScreenCTM(); if (!m || !p) return; const q = new DOMPoint(p.x, p.y).matrixTransform(m.inverse()); let more = false;
    EYE.forEach(([x, y], i) => aim(q.x - x, q.y - y).forEach((to, k) => { const gap = to - at[i][k]; at[i][k] += calm || Math.abs(gap) < 0.05 ? gap : gap * 0.28; more ||= Math.abs(gap) >= 0.05; }));
    pupils.forEach((g) => g.setAttribute("transform", `translate(${at[g.dataset.eye].map((v) => v.toFixed(2)).join(" ")})`));
    svg.classList.toggle("near", near(Math.hypot(q.x - 56, q.y - 47), svg.classList.contains("near")));
    if (more) busy = requestAnimationFrame(step);
  };
  // The nearer a piece stands, the more it shifts with the pointer, so the picture has depth.
  const see = (e) => { p = { x: e.clientX, y: e.clientY }; if (!calm) { svg.style.setProperty("--mx", ((e.clientX / innerWidth) * 2 - 1).toFixed(3)); svg.style.setProperty("--my", ((e.clientY / innerHeight) * 2 - 1).toFixed(3)); } if (!busy && svg.getBoundingClientRect().bottom > 0) busy = requestAnimationFrame(step); };
  addEventListener("pointermove", see, { passive: true }); addEventListener("pointerdown", see, { passive: true });
}
const smile = (x, y, k = 1) => `<path d="M${x - 9 * k} ${y}q${9 * k} ${8 * k} ${18 * k} 0" fill="none" stroke-width="3"/>`;
const wrap = (cls, body) => `<svg class="iz ${cls}" viewBox="0 0 600 560" aria-hidden="true" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

// With `ways` it is the picture at the top of the page: every channel arrives at one laptop, and the padlock sits on it.
export function laptop(ways = false) {
  const X = 70, Y = 400, W = 340, D = 230, on = (u, v) => [X + (u + v) * C, Y - u * 0.5 + v * 0.5], low = ([x, y]) => [x, y + 22], a = on(0, 0), b = on(W, 0), c = on(W, D), d = on(0, D);
  const keys = [0, 1, 2].map((j) => Array.from({ length: 9 }, (_, i) => `<rect x="${24 + i * 33}" y="${20 + j * 28}" width="26" height="21" rx="4"/>`).join("")).join("");
  const rows = [["#2be39a", 92], ["#ff8fab", 74], ["#8fd8ff", 104], ["#c9b6ff", 80]].map(([k, w], i) => `<g class="iz-row" style="--n:${i}"><circle cx="38" cy="${84 + i * 31}" r="9" fill="${k}" stroke-width="2"/><rect x="56" y="${79 + i * 31}" width="${w}" height="9" rx="4.5" fill="#dfe3ff" stroke="none"/><g fill="#8f97c9" stroke="none">${Array.from({ length: 8 }, (_, n) => `<circle cx="${196 + n * 12}" cy="${84 + i * 31}" r="3.4"/>`).join("")}</g></g>`).join("");
  const chat = [["Riya", 118, "#2be39a"], ["Kabir", 92, "#8fd8ff"], ["Meera", 134, "#ff8fab"], ["Dev", 104, "#c9b6ff"]].map(([n, w, k], i) => `<g class="iz-row" style="--n:${i}"><circle cx="38" cy="${82 + i * 32}" r="10" fill="${k}" stroke-width="2"/>${words(57, 87 + i * 32, n, 15, 'fill="#fff" stroke="none" font-weight="600"')}<g class="iz-stars" fill="#fff" stroke="none">${Array.from({ length: 10 }, (_, d) => words(122 + d * 15, 94 + i * 32, "*", 23, `text-anchor="middle" style="--d:${d + i * 2}" class="iz-star" font-weight="700"`)).join("")}</g></g>`).join("");
  const desk = `<rect x="13" y="13" width="314" height="194" rx="5" fill="#161a2e"/>${words(30, 47, "Students", 19, 'fill="#fff" stroke="none" font-weight="650"')}<g fill="#2be39a"><rect x="194" y="29" width="120" height="26" rx="13"/>${words(254, 47, "Numbers hidden", 12.5, `fill="${INK}" stroke="none" font-weight="700" text-anchor="middle"`)}</g>${chat}`;
  const screen = ways ? desk : `<rect x="13" y="13" width="314" height="194" rx="5" fill="#161a2e"/>${words(30, 47, "Students", 19, 'fill="#fff" stroke="none" font-weight="650"')}
    <g class="iz-export"><rect x="226" y="27" width="86" height="28" rx="5" fill="#2be39a"/>${words(269, 46, "Export", 14.5, `fill="${INK}" stroke="none" font-weight="650" text-anchor="middle"`)}</g>${rows}
    <g class="iz-shut"><rect x="13" y="13" width="314" height="194" rx="5" fill="#ff6f8f"/>${words(162, 108, "Locked", 46, `fill="${INK}" stroke="none" font-weight="750" text-anchor="middle" letter-spacing="-1.5"`)}${words(162, 138, "The list never left", 16, `fill="${INK}" stroke="none" font-weight="600" text-anchor="middle"`)}</g>`;
  const [fx, fy] = on(172, 188), w = 112, h = 94, deep = 54, top = fy - h, arch = "M28 30V-40a28 28 0 0 1 56 0V0";
  const lock = `<g class="iz-lock">${poly([[fx - deep * C, fy - deep * 0.5], [fx, fy], [fx, top], [fx - deep * C, top - deep * 0.5]], INK)}
    ${poly([[fx, top], [fx - deep * C, top - deep * 0.5], [fx + (w - deep) * C, top - (w + deep) * 0.5], [fx + w * C, top - w * 0.5]], "#b6ffe0")}
    <g transform="matrix(${C} -.5 0 1 ${fx - (deep / 2) * C} ${top - deep / 4})"><ellipse cx="28" cy="0" rx="14" ry="8" fill="${INK}"/><ellipse cx="84" cy="0" rx="14" ry="8" fill="${INK}"/>
      <g clip-path="url(#iz-cut${ways ? 2 : ""})"><g class="iz-arch" fill="none" stroke-linecap="butt"><path d="${arch}v2" stroke-width="23"/><path d="${arch}" stroke="#2be39a" stroke-width="17"/></g></g></g>
    <g class="iz-face" transform="matrix(${C} -.5 0 1 ${fx} ${top})"><rect width="${w}" height="${h}" rx="7" fill="#2be39a"/>${ways ? watcher() : eyes(56, 42)}${smile(56, 72)}</g></g>`;
  const way = (n, x, y, name, hue, pic, to) => `<g class="iz-way" style="--n:${n}"><path d="${to}" fill="none" stroke-dasharray="1 8" stroke-width="3.5"/>${board(x, y, 142, 50, 11, -1, ["#fff", "#dfe0ff", INK], `<g transform="translate(9 9)"><rect width="32" height="32" rx="7" fill="${hue}"/><g transform="translate(7 7)" fill="none" stroke-width="2.4">${pic}</g></g>${words(51, 31, name, 15.5, `fill="${INK}" stroke="none" font-weight="700"`)}`)}</g>`;
  const all = !ways ? "" : way(0, 8, 96, "WhatsApp", "#2be39a", `<path d="M9 1a8 8 0 1 1-3.6 15.1L1 17.5l1.4-4.2A8 8 0 0 1 9 1z"/>`, "M112 100V150") + way(1, 474, 128, "Calls", "#8fd8ff", `<path d="M4 1l3 4.5-2 2.5c1.2 2.5 2.8 4 5 5l2.5-2L17 14c-.5 2-2 3.2-4 3C6.5 16 2 11 1 5c0-2 1-3.6 3-4z"/>`, "M462 128L372 172") + way(2, 6, 526, "Walk-ins", "#ff8fab", `<circle cx="9" cy="5" r="4"/><path d="M1 17.5a8 7 0 0 1 16 0"/>`, "M74 486V430") + way(3, 474, 474, "Email", "#c9b6ff", `<rect x="0" y="2.5" width="18" height="13" rx="2"/><path d="M.5 4.5L9 10l8.5-5.5"/>`, "M536 432V384");
  const told = ways ? "" : `<g class="iz-told"><path d="M478 262V176" fill="none" stroke-dasharray="1 7"/>${board(446, 146, 148, 66, 10, -1, ["#fff", "#d9dcff", INK], `<circle class="iz-dot" cx="23" cy="33" r="10" fill="#ff6f8f"/>${words(43, 29, "Manager told", 15.5, `fill="${INK}" stroke="none" font-weight="700"`)}${words(43, 49, "0.12 seconds", 14, `fill="#444a63" stroke="none" font-weight="550"`)}`)}</g>`;
  return wrap(ways ? "iz-top" : "iz-laptop", `<defs><clipPath id="iz-cut${ways ? 2 : ""}"><rect x="-30" y="-140" width="180" height="143"/></clipPath></defs>
    ${all}${poly([a, d, low(d), low(a)], "#39d4e6")}${poly([d, c, low(c), low(d)], INK)}${poly([a, b, c, d], "#eefcff")}
    <g transform="matrix(${C} -.5 ${C} .5 ${X} ${Y})" stroke-width="2" fill="#7d68f2">${keys}<rect x="22" y="122" width="96" height="78" rx="7" fill="#c6f3fb"/></g>
    ${poly([on(168, 200), on(290, 200), on(290, 134), on(168, 134)], "#0b0d1433", 'stroke="none"')}
    ${board(X, Y - 220, W, 220, 13, -1, ["#7d68f2", "#fff", INK], screen)}${lock}${told}
    ${ways ? "" : `<path class="iz-hand" d="M0 0l0 30 7.5-6.5 5.5 12.5 6-2.6-5.4-12.4 10-.8z" fill="#fff"/>`}`);
}

const PIC = {
  pc: `<rect x="0" y="0" width="30" height="20" rx="3" fill="#7d68f2"/><path d="M15 20v7M7 27h16" fill="none"/>`,
  net: `<path d="M1 9a20 20 0 0 1 28 0M7 16a12 12 0 0 1 16 0" fill="none" stroke-width="3.5"/><circle cx="15" cy="24" r="3" fill="${INK}"/>`,
  pin: `<rect x="0" y="4" width="30" height="20" rx="4" fill="#ff8fab"/><g fill="${INK}" stroke="none"><circle cx="8" cy="14" r="2.4"/><circle cx="15" cy="14" r="2.4"/><circle cx="22" cy="14" r="2.4"/></g>`,
  yes: `<circle cx="15" cy="7" r="6.5" fill="#39d4e6"/><path d="M2 27a13 11 0 0 1 26 0z" fill="#39d4e6"/>`,
};
const CARDS = [["pc", "Office", "computer", 20, 118], ["net", "Office", "network", 20, 316], ["pin", "Your", "PIN", 446, 168], ["yes", "Manager’s", "yes", 446, 366]];
export function phone() {
  const card = ([k, one, two, x, y], n) => `<g class="iz-card" style="--n:${n}"><path d="${x < 200 ? `M${x + 128} ${y + 108}L${x + 160} ${y + 90}H222` : `M${x + 4} ${y + 46}L${x - 26} ${y + 62}H398`}" fill="none"/>${board(x, y, 138, 78, 11, 1, ["#fff", "#e3e0ff", INK], `<g transform="translate(13 13)">${PIC[k]}</g>${words(53, 27, one, 14.5, `fill="${INK}" stroke="none" font-weight="700"`)}${words(53, 45, two, 14.5, `fill="${INK}" stroke="none" font-weight="700"`)}<g class="iz-ok"><circle cx="24" cy="61" r="9" fill="#2be39a"/><path d="M20 61l3 3.4 5.4-6.4" fill="none"/></g>`)}</g>`;
  const inside = `<rect x="11" y="11" width="172" height="350" rx="17" fill="#f3f1ff"/><rect x="69" y="21" width="56" height="13" rx="6.5" fill="${INK}"/>
    <g transform="translate(42 60)"><path d="M27 48V31a28 28 0 0 1 56 0v17" fill="none" stroke-width="20" stroke-linecap="butt"/><path d="M27 48V31a28 28 0 0 1 56 0v17" fill="none" stroke="#39d4e6" stroke-width="14.5" stroke-linecap="butt"/><rect x="0" y="42" width="110" height="88" rx="13" fill="#39d4e6"/>${eyes(55, 78)}${smile(55, 108)}</g>
    <g class="iz-frame" fill="none" stroke="#7d68f2" stroke-width="4"><path d="M26 68V48h20M168 68V48h-20M26 184v20h20M168 184v20h-20"/></g><path class="iz-scan" d="M26 58H168" stroke="#ff6f8f" stroke-width="4"/>
    ${words(97, 236, "Code on your phone", 14, `fill="#444a63" stroke="none" font-weight="600" text-anchor="middle"`)}
    <g class="iz-code">${[..."482913"].map((n, i) => `<g class="iz-d" style="--n:${i}"><rect x="${22 + i * 25.4}" y="248" width="22" height="31" rx="5" fill="#fff" stroke-width="2"/>${words(33 + i * 25.4, 270, n, 19, `fill="${INK}" stroke="none" font-weight="700" text-anchor="middle"`)}</g>`).join("")}</g>
    <g class="iz-wait"><rect x="22" y="298" width="150" height="42" rx="8" fill="#dcd7fb"/>${words(97, 325, "Checking", 17, `fill="#444a63" stroke="none" font-weight="700" text-anchor="middle"`)}</g><g class="iz-open"><rect x="22" y="298" width="150" height="42" rx="8" fill="#2be39a"/>${words(97, 325, "Door open", 17, `fill="${INK}" stroke="none" font-weight="750" text-anchor="middle"`)}</g>`;
  return wrap("iz-phone", `<ellipse cx="318" cy="516" rx="150" ry="30" fill="#0b0d1426" stroke="none"/>${CARDS.slice(0, 2).map(card).join("")}${Array.from({ length: 18 }, (_, i) => `<rect transform="matrix(${C} .5 0 1 ${208 + (34 - i * 2) * C} ${48 - (34 - i * 2) / 2})" width="194" height="372" rx="24" fill="${INK}"/>`).join("")}${poly([[208 + 22 * C, 59], [208 + 52 * C, 44], [208 + 204 * C, 120], [208 + 174 * C, 135]], "#fff")}<g transform="matrix(${C} .5 0 1 208 48)"><rect width="194" height="372" rx="24" fill="#7d68f2"/>${inside}</g>${CARDS.slice(2).map((c, i) => card(c, i + 2)).join("")}`);
}
