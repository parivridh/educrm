// Catching up on a student in two lines. This version follows plain rules, costs nothing and is always there.
// Where an AI is connected, one press lets it write a better one from the same masked timeline.
import { ago } from "./ui.js";

const TOPICS = [[/hostel|accommodation|\broom/i, "the hostel"], [/two parts|instal|\bpay|\bfees?\b|cost/i, "fees"], [/scholar|\d\d ?%|marks/i, "scholarships"], [/last date|deadline|apply/i, "how to apply"], [/visit|campus|tour/i, "a campus visit"], [/placement|\bjobs?\b|package/i, "placements"], [/document|certificate/i, "documents"], [/\btest\b|exam|entrance/i, "the entrance test"], [/for a call|call me|\bring me/i, "a call"]];
const topic = (text) => TOPICS.find(([r]) => r.test(text))?.[1];
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const WRITTEN = ["whatsapp", "sms", "email", "chat"], SPOKEN = ["call", "video"];

export function gist(l, thread) {
  const asked = thread.filter((e) => e.dir === "in" && (WRITTEN.includes(e.ch) || e.ch === "form")), about = [...new Set(asked.map((e) => topic(e.text)).filter(Boolean).reverse())].slice(0, 3).reverse();
  const ours = thread.filter((e) => e.dir === "out"), replies = ours.filter((e) => WRITTEN.includes(e.ch)).length, talks = thread.filter((e) => SPOKEN.includes(e.ch)).length, last = thread.filter((e) => e.dir === "out" || SPOKEN.includes(e.ch)).at(-1), open = l.wait && topic(asked.at(-1)?.text || "");
  const done = [replies && many(replies, "reply", "replies"), talks && many(talks, "call", "calls")].filter(Boolean);
  return [
    about.length ? `Asked about ${list(about)}.` : asked.length ? `Wrote to us ${asked.length === 1 ? "once" : `${asked.length} times`}.` : "",
    done.length ? `${list(done)} so far${last ? `, the last ${ago(last.ts)} by ${last.who.split(" ")[0]}` : ""}.` : l.wait ? "Nobody has answered yet." : "",
    open && done.length ? `Still waiting to hear about ${open}.` : "",
  ].filter(Boolean).join(" ");
}
