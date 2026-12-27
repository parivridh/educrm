// Measures what one staff action really uses, with the live line of a counsellor, a team lead and
// a manager all open, then works out how many counsellors fit in the host's free daily allowance.
import { setup, line, post } from "./client.mjs";
import { FREE_SEATS } from "../public/js/insights.js";
const FREE = { requests: 100_000, read: 5_000_000, written: 100_000 }, ACTIONS = 100, ENQUIRIES = 10; // per counsellor per day, an assumption
const o = await setup(), ask = await o.who("ananya"), boss = await o.who("vikram"), lead = await o.who("kavita");
const lines = [await line(o, ask), await line(o, lead), await line(o, boss)];
const use = async () => (await boss("GET", "/state")).json.use;
const students = (await ask("GET", "/state")).json.leads.slice(0, 6), all = (await boss("GET", "/state")).json.leads.length;
const a = await use(), b = await use(); // what asking itself uses
let n = 0; const run = async (...x) => { const r = await ask(...x); if (r.status !== 200) throw new Error(`${x[1]}: ${r.text}`); n++; };
// Ten actions with one student: a typical mix of a counsellor's day.
for (const s of students) {
  for (let i = 0; i < 3; i++) await run("GET", `/lead/${s.id}`);
  for (const channel of ["whatsapp", "email", "sms", "note"]) await run("POST", `/lead/${s.id}/send`, { channel, text: "Thanks, I will check and tell you today." });
  await run("POST", `/lead/${s.id}/call`, { channel: "call", seconds: 120 });
  await run("POST", `/lead/${s.id}/due`, { due: Date.now() + 864e5 });
  await run("POST", `/lead/${s.id}/stage`, { stage: s.stage === "Applied" ? "Counselling" : "Applied" });
}
const c = await use(), per = {}; for (const k of ["req", "read", "written"]) per[k] = (c[k] - b[k] - (b[k] - a[k])) / n;
const e0 = await use(); for (let i = 0; i < 5; i++) await post(`/api/${o.id}/enquire`, { name: "Cost Check", phone: `12345000${10 + i}`, question: "What is the fee?", consent: true });
const e1 = await use(), enquiry = {}; for (const k of ["req", "read", "written"]) enquiry[k] = (e1[k] - e0[k] - (b[k] - a[k])) / 5;
const day = (k) => ACTIONS * per[k] + ENQUIRIES * enquiry[k], seats = Math.floor(Math.min(FREE.requests / day("req"), FREE.read / day("read"), FREE.written / day("written")));
lines.forEach((l) => l.close());
const f = (x) => Object.values(x).map((v) => v.toFixed(2).padStart(9)).join("");
console.log(`                requests rows read  rows written
One action     ${f(per)}
One new enquiry${f(enquiry)}   (${all} students on file)
At ${ACTIONS} actions and ${ENQUIRIES} new enquiries per counsellor per day, the free plan holds about ${seats} counsellors.`);
if (seats < FREE_SEATS) { console.error(`The app says the free plan carries ${FREE_SEATS} counsellors. It now carries ${seats}.`); process.exit(1); }
process.exit(0);
