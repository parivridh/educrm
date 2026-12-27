// Synthetic data only. Names are random combinations, emails use example.com, and
// the numbers start with 1, which no Indian mobile does, so nobody real can be reached.

export const STAFF = [
  { id: "ananya", name: "Ananya Rao", role: "counsellor", langs: ["Kannada", "English"], focus: ["BBA", "B.Com"] },
  { id: "rohan", name: "Rohan Mehta", role: "counsellor", langs: ["Hindi", "English"], focus: ["B.Tech", "BCA"] },
  { id: "farah", name: "Farah Khan", role: "counsellor", langs: ["Hindi", "Urdu", "English"], focus: ["MBA", "BBA"] },
  { id: "joseph", name: "Joseph Mathew", role: "counsellor", langs: ["Malayalam", "Tamil", "English"], focus: ["B.Tech", "B.Sc"] },
  { id: "kavita", name: "Kavita Iyer", role: "lead", langs: ["Tamil", "English"], focus: [] },
  { id: "vikram", name: "Vikram Sethi", role: "manager", langs: ["Hindi", "English"], focus: [] },
];
// What the sample office has on its notice board, what each counsellor aims for, and what they have written down for themselves.
export const BOARD = (now, uid) => ({
  notices: [["Kavita Iyer", 3, "Open day on Saturday at 10. Please be at the front desk by 9:30."], ["Vikram Sethi", 26, "BBA has few seats left. Call everybody who has applied before you call anybody new."], ["Vikram Sethi", 50, "The hostel list for girls is final. Send it to every parent who asked."]].map(([by, h, text]) => ({ id: uid(), ts: now - h * 36e5, by, text })),
  targets: { ananya: 6, rohan: 4, farah: 6, joseph: 5 },
  todo: Object.fromEntries([["ananya", ["Send the hostel list to three parents", "Ask Kavita about the sports quota", "Prepare for the campus visit"]], ["vikram", ["Approve the new office laptop", "Set January targets", "Read the monthly report"]], ["kavita", ["Share out the new enquiries", "Plan the open day desk"]]].map(([who, list]) => [who, list.map((text, i) => ({ id: uid(), text, ts: now - (i + 1) * 36e5, ...(i === 2 && { done: true }) }))])),
});
export const DEMO_PIN = "246810";
export const COURSES = ["BBA", "B.Com", "B.Tech", "BCA", "MBA", "B.Sc"];
export const LANGS = ["English", "Hindi", "Kannada", "Tamil", "Malayalam", "Urdu"];
export const STAGES = ["New", "Contacted", "Counselling", "Applied", "Enrolled"];
// A student can also leave the path, with a reason, so the manager can see why students are lost.
export const LOST = "Not joining", REASONS = ["Fees too high", "Chose another college", "Not eligible", "No answer", "Changed plans"];

const FIRST = "Riya Aarav Meera Kabir Ishita Dev Sneha Arjun Pooja Nikhil Tara Yash Lakshmi Imran Diya Sahil Neha Varun Aisha Karthik Shreya Manav Divya Rahul Anjali Omkar Nandini Zoya Pranav Simran Gokul Bhavna".split(" ");
const LAST = "Nair Sharma Gowda Patel Reddy Das Fernandes Joshi Pillai Verma Shetty Ansari".split(" ");
const CITY = "Bengaluru Mysuru Kochi Chennai Hyderabad Pune Lucknow Jaipur Hubballi Coimbatore".split(" ");

// What students ask, each with the answer an admission desk gives. No question is ever paired with the wrong answer.
const TALKS = [
  ["Hi, is the hostel included in the fee?", "Hostel is optional and billed separately from the fee. Shall I send you the room options?"],
  ["What is the last date to apply?", "Applications are open until 31 January. I can help you fill in the form today."],
  ["Can I pay the first semester in two parts?", "Yes, you can pay in two parts. I have noted it on your file."],
  ["Is there a scholarship for 90% in Class 12?", "Yes, 90% qualifies for the merit scholarship. Please bring your marks card when you come."],
  ["Do you have a campus visit this weekend?", "Yes, you can visit on Saturday between 10 and 4. Shall I book you a time?"],
  ["My father wants to speak to someone about placements.", "Of course. I can call you both this evening and go through the placements. Does 6 pm suit you?"],
  ["Is the entrance test online?", "Yes, the entrance test is online and takes an hour. You can choose the day."],
  ["Which documents do I need for admission?", "Your Class 10 and 12 marksheets, an ID proof and two photos. Copies are fine for now."],
  ["How many seats are left in this course?", "A few are still open. Your place is held as soon as the form is in."],
  ["What is the total fee for all the years?", "I am sending you the full fee sheet, year by year, so there are no surprises later."],
  ["Is there a college bus from the city?", "Yes, buses run from eight points in the city. I will send you the routes and timings."],
  ["Do you accept marks from another state board?", "Yes, marks from every recognised state board are accepted."],
  ["Can I change my course after the first semester?", "You can ask for a change after the first semester if there is a seat."],
  ["Is there a hostel for girls inside the campus?", "Yes, the girls’ hostel is inside the campus, with a warden day and night."],
  ["When does the new batch begin?", "Classes begin in the first week of July. You will get the exact date with your offer letter."],
  ["Can my mother come with me for the visit?", "Please do bring her along. Parents often have the best questions on a visit."],
];
export const INBOUND = TALKS.map(([q]) => q);
// One realistic message for each channel, for the test panel of a demo office.
export const TRY = {
  whatsapp: { text: "Hello, I am the parent. What is the total fee, and can we pay in two parts?" },
  call: { heard: "Transcript: “I have finished Class 12. Is there still a seat, and when does the course begin?”" },
  email: { text: "Please find my Class 12 marksheet for the application.", file: "class-12-marksheet.pdf" },
  sms: { text: "Yes, I will come for the campus visit on Saturday." },
  chat: { text: "Hi, is there a scholarship for 90% in Class 12?" },
};

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, IST = 5.5 * HOUR; // the sample college is in India, wherever the server is
const hour = (t) => ((t + IST) % DAY) / HOUR, midnight = (t) => Math.floor((t + IST) / DAY) * DAY - IST;
export const atWork = (t) => hour(t) >= 9.5 && hour(t) <= 19;
// How long each waiting student has waited, in minutes, by their place in the list. The first eight are new enquiries.
const WAITS = { 0: 128, 7: 12, 8: 47, 15: 4, 16: 74, 23: 26, 24: 185, 3: 400, 12: 34, 21: 18 };
const PUT = ["fair", "site", "social", "poster", "school"]; // where those who filled in the form had found the college
const TWIN = 1, AGAIN = "Which documents do I need for admission?"; // the student who is there twice, and what they asked the second time
const CHATTED = [10, 16, 30]; // who began in the web chat on the college's own site
const RANG = 24; // who came by three channels within the hour, the last of them a call that nobody took
const LOST_FOR = { 4: 0, 13: 1, 20: 0, 31: 1 }; // who left, and which of the reasons they gave
// When the office gets back to whoever is not waiting: 0 is later today, 1 is tomorrow, and -1 was yesterday and is late.
const PLAN = [1, 0, -1, 1, 2, 0, 3, 1, -1, 0, 2, 4, -1, 1, 2, 0, 5, 3];

export function makeLeads(now) {
  let s = 7, planned = 0;
  const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(rnd() * a.length)];
  // The desk answers between 9:30 and 19:00, within the hour. What comes in at night is answered the next morning.
  const open = (t) => (hour(t) < 9.5 ? midnight(t) + (9.5 + rnd()) * HOUR : hour(t) > 19 ? midnight(t) + DAY + (9.5 + rnd()) * HOUR : t);
  const awake = (t) => (hour(t) < 7.5 ? midnight(t) + (7.5 + rnd() * 3) * HOUR : t); // students write late, but not at four in the morning
  const reply = (t) => open(t + (4 + rnd() * 52) * MIN);
  const slot = (add) => midnight(now) + add * DAY + (9.5 + Math.floor(rnd() * 19) / 2) * HOUR;
  const later = () => { const t = Math.ceil((now + IST + (0.5 + rnd() * 3) * HOUR) / (30 * MIN)) * 30 * MIN - IST; return midnight(t) === midnight(now) && hour(t) >= 9.5 && hour(t) <= 19 ? t : hour(now) < 9.5 ? slot(0) : slot(1); };
  const leads = FIRST.map((first, i) => {
    const last = LAST[(i * 5) % LAST.length], stage = STAGES[[0, 1, 1, 2, 2, 3, 4, 0][i % 8]], gone = i in LOST_FOR, wait = !gone && WAITS[i], news = stage === "New" && !gone;
    const way = pick(["form", "whatsapp", "call", "walkin", "email", "sms"]), source = CHATTED.includes(i) ? "chat" : i === RANG ? "form" : way, course = COURSES[(i * 3 + (i >> 2) * 4) % COURSES.length], events = [];
    const add = (ts, ch, dir, text) => events.push({ ts: Math.round(ts), ch, dir, text });
    const hello = (ts, q) => add(ts, source, "in", source === "form" ? "Filled in the enquiry form" : source === "call" ? (news ? "Missed call" : "Incoming call, 2 min 14 sec") : source === "walkin" ? "Visited the front desk" : TALKS[q][0]);
    if (i === RANG) { hello(now - (wait + 38) * MIN); add(now - (wait + 21) * MIN, "whatsapp", "in", TALKS[3][0]); add(now - wait * MIN, "call", "in", "Missed call"); }
    else if (news) hello(now - wait * MIN, i % TALKS.length);
    else {
      let t = now - (2 + rnd() * 9) * DAY; t = midnight(t) + (8.5 + rnd() * 12) * HOUR;
      const turns = gone ? 1 : 1 + Math.floor(rnd() * 3), gap = Math.max(0, now - t - DAY) / turns, end = now - ((wait || 20) + 15) * MIN;
      hello(t, i % TALKS.length);
      // Whoever left asked twice: the first answer took two days, and the second never came.
      if (gone) { const a = Math.min(open(t + (34 + rnd() * 8) * HOUR), open(now - 26 * HOUR)); add(a, "whatsapp", "out", "Thank you for asking about us. When is a good time to call you?"); add(Math.min(a + 7 * HOUR, now - 5 * HOUR), "whatsapp", "in", TALKS[[0, 2, 9, 3][i % 4]][0]); }
      else for (let n = 0; n < turns; n++) {
        const k = (i + n * 5) % TALKS.length, visit = ["call", "form", "walkin"].includes(source), ch = n ? pick(["whatsapp", "whatsapp", "email", "sms"]) : visit ? "whatsapp" : source;
        if (n) t = awake(Math.max(events.at(-1).ts + 20 * MIN, t + gap * (0.6 + rnd() * 0.4)));
        const a = reply(t); if (a > end) break;
        if (n) add(t, ch, "in", TALKS[k][0]);
        add(a, ch, "out", !n && visit ? `Thank you for your interest in ${course}. ${TALKS[k][1]}` : TALKS[k][1]);
        const c = open(a + (0.2 + rnd() * 0.5) * gap + 25 * MIN), video = stage !== "Contacted" && rnd() < 0.4;
        if (rnd() < 0.62 && c < end) add(c, video ? "video" : "call", "out", `${video ? "Video session" : "Outgoing call"}, ${(video ? 6 : 1) + Math.floor(rnd() * 8)} min ${String(Math.floor(rnd() * 60)).padStart(2, "0")} sec`);
        t = events.at(-1).ts;
      }
      if (wait) { const q = [9, 2, 0][i % 3]; add(now - wait * MIN, "whatsapp", "in", TALKS[q][0]); }
    }
    return {
      name: `${first} ${last}`,
      phone: `9110000${String(10000 + i * 317).slice(-5)}`,
      email: `${first}.${last}@example.com`.toLowerCase(),
      course, lang: LANGS[(i * 5 + (i >> 1) * 2) % LANGS.length],
      city: pick(CITY), source, stage, created: events[0].ts, events,
      due: stage === "Enrolled" || gone ? null : wait ? later() : ((d) => (d ? slot(d) : later()))(PLAN[planned++ % PLAN.length]),
      lost: gone ? REASONS[LOST_FOR[i]] : null, fee: stage === "Enrolled" && i !== 30 ? Math.round(events.at(-1).ts + 2 * HOUR) : null,
      page: source === "chat", via: source === "form" ? PUT[i % PUT.length] : null,
    };
  });
  // One of them wrote again from another email address, so there are two records of the same person to join.
  const same = leads[TWIN], ts = Math.round(Math.max(same.events.at(-1).ts + 5 * MIN, now - 41 * MIN));
  leads.push({ ...same, phone: "", email: "hello." + same.email, source: "email", via: null, stage: "New", created: ts, fee: null, due: later(), events: [{ ts, ch: "email", dir: "in", text: AGAIN }] });
  // What WhatsApp and the phone company reported: read when the student wrote back, otherwise delivered.
  for (const l of leads) l.events.forEach((e, i) => { if (e.dir === "out" && e.ch === "whatsapp") e.st = l.events.slice(i + 1).some((x) => x.dir === "in" && x.ch === "whatsapp") ? 3 : 2; else if (e.dir === "out" && e.ch === "sms") e.st = 2; });
  return leads;
}
