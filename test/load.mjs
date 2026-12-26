// A busy day in a minute: 2,000 students on file and 60 staff screens open, all working at once.
import { setup, line } from "./client.mjs";
const STUDENTS = Number(process.argv[2] || 2000), SCREENS = Number(process.argv[3] || 60);
const o = await setup(), boss = await o.who("vikram"), t0 = Date.now();
const courses = ["BBA", "B.Com", "B.Tech", "BCA", "MBA", "B.Sc"], langs = ["English", "Hindi", "Kannada", "Tamil", "Malayalam"];
const start = (await boss("GET", "/state")).json.leads.length, rows = Array.from({ length: STUDENTS - start }, (_, i) => ({ name: `Load Test ${i}`, phone: String(1300000000 + i), course: courses[i % 6], lang: langs[i % 5] }));
for (let i = 0; i < rows.length; i += 100) await boss("POST", "/import", { rows: rows.slice(i, i + 100), consent: true });
const total = (await boss("GET", "/state")).json.leads.length; if (total !== STUDENTS) throw new Error(`Only ${total} students are on file.`);
console.log(`${total} students on file, brought in within ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const people = ["ananya", "rohan", "farah", "joseph"], team = [];
for (let i = 0; i < SCREENS; i++) { const ask = await o.who(people[i % 4]); team.push({ ask, live: await line(o, ask) }); }
const watch = await line(o, boss), size = JSON.stringify(watch.got[0] || (await watch.until((m) => m.t === "state"))).length;
const mine = await Promise.all(team.slice(0, 4).map(async (p) => (await p.ask("GET", "/state")).json.leads));
const saved = [], shown = []; let failed = 0;
watch.ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.t === "lead") shown.push(Date.now() - m.lead.touched); });
await Promise.all(team.map(async (p, i) => {
  for (let k = 0; k < 8; k++) {
    const list = mine[i % 4], l = list[(i * 31 + k * 7) % list.length];
    await new Promise((r) => setTimeout(r, Math.random() * 1500));
    const at = performance.now(), r = await p.ask("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text: `Reply ${i}-${k} is on its way` });
    r.status === 200 ? saved.push(performance.now() - at) : (failed++, console.log(r.text));
  }
}));
const p = (a, q) => a.sort((x, y) => x - y)[Math.floor(a.length * q)].toFixed(0);
console.log(`${SCREENS} screens, ${saved.length} messages, ${failed} failed
Saved:                      half within ${p(saved, 0.5)} ms, 95% within ${p(saved, 0.95)} ms
On the manager's screen:    half within ${p(shown, 0.5)} ms, 95% within ${p(shown, 0.95)} ms
First picture for a manager: ${(size / 1024).toFixed(0)} KB`);
process.exit(0);
