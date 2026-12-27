// The day as a sky. The sun is the clock, and every follow-up sits on its path at the hour it was promised.
// This half only works things out, so it can be tested without a page. calendar.js draws it.
export const FROM = 7, TO = 21, STEP = 0.25;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Where an hour sits, in hundredths of the picture. Past either end the sun goes on below the ground.
export function spot(h) {
  const p = (h - FROM) / (TO - FROM);
  return { p, x: 5 + p * 90, y: 76 - Math.sin(Math.PI * p) * 47 };
}
// The other way round: letting go at x means this hour, in quarters. Never earlier than `least`.
export function hourAt(x, least = FROM) {
  const h = Math.round((FROM + ((x - 5) / 90) * (TO - FROM)) / STEP) * STEP, low = Math.ceil(least / STEP) * STEP;
  return clamp(h, clamp(low, FROM, TO), TO);
}
export const onDate = (day, h) => { const d = new Date(day); d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0); return d.getTime(); };
// Top, middle and foot of the sky at a few moments of the day. Everything between is mixed.
const SKY = [
  [0, "#0a0e2c", "#171a50", "#2c2666"], [5, "#0f1440", "#33307a", "#83508f"], [6.75, "#2c4fae", "#c9789c", "#ffb693"], [9, "#1c5fc4", "#4f9ce8", "#bfe4f7"],
  [14.5, "#1a59bd", "#4a98e6", "#c4e5f6"], [17, "#30469f", "#c8648f", "#ffa477"], [18.5, "#241f68", "#7c3a96", "#ee7272"], [20, "#10143f", "#33297a", "#7a417f"], [24, "#0a0e2c", "#171a50", "#2c2666"],
];
const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), mix = (a, b, t) => "#" + [0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, "0")).join("");
export function sky(hour) {
  const h = ((hour % 24) + 24) % 24, i = SKY.findIndex(([at], n) => h >= at && h < SKY[n + 1][0]), a = SKY[i], b = SKY[i + 1], t = (h - a[0]) / (b[0] - a[0]);
  return { colours: [1, 2, 3].map((n) => mix(a[n], b[n], t)), night: h < 12 ? clamp((6.8 - h) / 1.6, 0, 1) : clamp((h - 17.6) / 1.8, 0, 1) };
}
// Faces at about the same hour stand in a stack: under the path in the middle of the day, above it near the ends.
export function stack(list, room = 4.2, most = 3) {
  const seen = [];
  return list.map((one) => { const at = spot(clamp(one.h, FROM, TO)), near = seen.filter((s) => Math.abs(s.x - at.x) < room), lane = near.length ? Math.max(...near.map((s) => s.lane)) + 1 : 0, put = { ...one, ...at, lane, up: at.p < 0.2 || at.p > 0.8, over: lane >= most }; seen.push(put); return put; });
}
// How long until the next one, the way a person would say it.
export function left(ms) {
  const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60);
  return m < 1 ? "now" : h >= 24 ? `in ${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? "" : "s"}` : h ? `in ${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `in ${m} min`;
}
