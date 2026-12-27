// Synthetic data only. Names are random combinations, emails use example.com, and
// the numbers start with 1, which no Indian mobile does, so nobody real can be reached.

export const STAFF = [
  { id: "ananya", name: "Ananya Rao", role: "counsellor", langs: ["Kannada", "English"], focus: ["BBA", "B.Com"] },
  { id: "rohan", name: "Rohan Mehta", role: "counsellor", langs: ["Hindi", "English"], focus: ["B.Tech", "BCA"] },
  { id: "farah", name: "Farah Khan", role: "counsellor", langs: ["Hindi", "Urdu", "English"], focus: ["MBA", "BBA"] },
  { id: "joseph", name: "Joseph Mathew", role: "counsellor", langs: ["Malayalam", "Tamil", "English"], focus: ["B.Tech", "B.Sc"] },
  { id: "kavita", name: "Kavita Iyer", role: "lead", langs: ["Tamil", "English"], focus: [] },
  { id: "meera", name: "Meera Joshi", role: "finance", langs: ["Hindi", "English"], focus: [] },
  { id: "vikram", name: "Vikram Sethi", role: "manager", langs: ["Hindi", "English"], focus: [] },
];
export const DEMO_PIN = "246810";
export const COURSES = ["BBA", "B.Com", "B.Tech", "BCA", "MBA", "B.Sc"];
export const LANGS = ["English", "Hindi", "Kannada", "Tamil", "Malayalam", "Urdu"];
export const STAGES = ["New", "Contacted", "Counselling", "Applied", "Enrolled"];
// A student can also leave the path, with a reason, so the manager can see why students are lost.
export const LOST = "Not joining", REASONS = ["Fees too high", "Chose another college", "Not eligible", "No answer", "Changed plans"];

const FIRST = "Riya Aarav Meera Kabir Ishita Dev Sneha Arjun Pooja Nikhil Tara Yash Lakshmi Imran Diya Sahil Neha Varun Aisha Karthik Shreya Manav Divya Rahul Anjali Omkar Nandini Zoya Pranav Simran Gokul Bhavna".split(" ");
const LAST = "Nair Sharma Gowda Patel Reddy Das Fernandes Joshi Pillai Verma Shetty Ansari".split(" ");
const CITY = "Bengaluru Mysuru Kochi Chennai Hyderabad Pune Lucknow Jaipur Hubballi Coimbatore".split(" ");

export const INBOUND = [
  "Hi, is the hostel included in the fee?",
  "What is the last date to apply?",
  "Can I pay the first semester in two parts?",
  "Is there a scholarship for 90% in Class 12?",
  "Do you have a campus visit this weekend?",
  "My father wants to speak to someone about placements.",
  "Is the entrance test online?",
  "Which documents do I need for admission?",
];
// One realistic message for each channel, for the test panel of a demo office.
export const TRY = {
  whatsapp: { text: "Hello, I am the parent. What is the total fee, and can we pay in two parts?" },
  call: { heard: "Transcript: “I have finished Class 12. Is there still a seat, and when does the course begin?”" },
  email: { text: "Please find my Class 12 marksheet for the application.", file: "class-12-marksheet.pdf" },
  sms: { text: "Yes, I will come for the campus visit on Saturday." },
  chat: { text: "Hi, is there a scholarship for 90% in Class 12?" },
};
const OUTBOUND = [
  "Yes, hostel is optional and billed separately. Shall I send the breakup?",
  "Applications are open until 31 January. I can help you fill the form today.",
  "You can pay in two parts. I have added the plan to your file.",
  "Your marks qualify for the merit scholarship. Let me walk you through it.",
];

export function makeLeads(now) {
  let s = 7;
  const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const HOUR = 3600e3;
  return FIRST.map((first, i) => {
    const last = LAST[(i * 5) % LAST.length];
    const stage = STAGES[[0, 1, 1, 2, 2, 3, 4, 0][i % 8]];
    const created = now - Math.floor((stage === "New" ? 0.2 + rnd() * 3 : 24 + rnd() * 260) * HOUR);
    const source = pick(["form", "whatsapp", "call", "walkin", "email", "sms"]);
    const events = [{ ts: created, ch: source, dir: "in", text: source === "form" ? "Filled in the enquiry form" : source === "call" ? "Incoming call, 2 min 14 sec" : source === "walkin" ? "Visited the front desk" : INBOUND[i % INBOUND.length] }];
    if (stage !== "New") {
      const turns = 2 + Math.floor(rnd() * 4);
      for (let t = 0; t < turns; t++) {
        const ts = created + ((now - created) * (t + 1)) / (turns + 1);
        const ch = pick(["whatsapp", "call", "email", "sms", "video", "whatsapp"]);
        const out = t % 2 === 0;
        events.push({ ts, ch, dir: out ? "out" : "in", text: ch === "call" ? `${out ? "Outgoing" : "Incoming"} call, ${1 + Math.floor(rnd() * 8)} min 20 sec` : ch === "video" ? "Video session, 11 min 05 sec" : out ? OUTBOUND[(i + t) % OUTBOUND.length] : INBOUND[(i + t) % INBOUND.length] });
      }
    }
    // A call that was picked up leaves nobody waiting, so whoever is still waiting has written.
    const end = events.at(-1), at = i % INBOUND.length;
    if (events.length > 1 && end.dir === "in" && ["call", "video"].includes(end.ch)) Object.assign(end, { ch: "whatsapp", text: [...INBOUND.slice(at), ...INBOUND.slice(0, at)].find((q) => !events.some((e) => e.text === q)) });
    return {
      name: `${first} ${last}`,
      phone: `9110000${String(10000 + i * 317).slice(-5)}`,
      email: `${first}.${last}@example.com`.toLowerCase(),
      course: COURSES[(i * 3 + (i >> 2)) % COURSES.length],
      lang: LANGS[(i * 2 + (i >> 1)) % LANGS.length],
      city: pick(CITY), source, stage, created, events,
      due: stage === "Enrolled" ? null : now + Math.floor((rnd() * 60 - 14) * HOUR),
      lost: i % 9 === 4 ? REASONS[Math.floor(i / 9) % 2 ? 1 : i % 5] : null,
    };
  });
}
