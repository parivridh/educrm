// Shared by the pages of a team lead and a manager: counts from the server, plain bars, sharing work out and what it costs.
import { $, esc, toast } from "./ui.js";
import * as A from "./api.js";

// Name, share of the full bar (0 to 1), the words at the end, and the colour.
export const bars = (rows, cls = "") => `<div class="hb ${cls}">${rows.map(([name, part, text, tone = ""]) => `<div><span>${esc(name)}</span><b class="track"><i class="${tone}" style="width:${Math.min(100, Math.max(0.4, part * 100))}%"></i></b><em>${text}</em></div>`).join("")}</div>`;
export const span = (ms) => (ms == null ? "No replies yet" : ms < 36e5 ? `${Math.max(1, Math.round(ms / 6e4))} min` : ms < 864e5 ? `${(ms / 36e5).toFixed(1)} h` : `${(ms / 864e5).toFixed(1)} days`);

// Counts are fetched when a page that shows them is opened, and then kept for half a minute.
let kept = null, at = 0, asking = false;
export const forget = () => { kept = null; at = 0; };
export function stats(redraw) {
  if (!asking && Date.now() - at > 3e4) { asking = true; A.api("GET", "/stats").then((r) => { kept = r; at = Date.now(); asking = false; redraw(); }, () => { asking = false; at = Date.now(); }); }
  return kept;
}

// Takes from whoever has most and gives to whoever has least, until nobody is more than one ahead.
export function shareEvenly(S, sure) {
  const cs = S.staff.filter((x) => x.role === "counsellor" && !x.locked), load = new Map(cs.map((c) => [c.id, S.leads.filter((l) => l.owner === c.id && l.stage !== "Enrolled" && l.stage !== S.lost && !l.wait)])), moves = [];
  for (let n = 0; n < 60; n++) {
    const sorted = [...load].sort((a, b) => b[1].length - a[1].length), [most, least] = [sorted[0], sorted.at(-1)];
    if (!most || most[1].length - least[1].length < 2) break;
    const l = most[1].pop(); least[1].push(l); moves.push([l.id, least[0]]);
  }
  if (!moves.length) return toast("Everyone already has a fair share.", "good");
  sure("Share students evenly?", `${moves.length} student${moves.length === 1 ? "" : "s"} who are not waiting on a reply will move from the busiest counsellors to the quietest.`, "Yes, share them", async () => { for (const [id, to] of moves) await A.api("POST", "/assign", { lead: id, to }); }, "Shared out");
}

export const RIVALS = [["EduCRM", 0], ["TeleCRM", 799], ["LeadSquared Sales Pro", 2500], ["LeadSquared Super", 5000]];
export const rupees = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
export function money(host, seats = 20) {
  const draw = (n) => {
    const max = n * 5000 * 12;
    $(".mbars", host).innerHTML = bars(RIVALS.map(([k, p]) => [k, (n * p * 12) / max, p ? rupees(n * p * 12) : "₹0", p ? "dim" : "good"]), "w3x");
    $(".msave", host).textContent = `${n} counsellor${n === 1 ? "" : "s"} save ${rupees(n * 799 * 12)} a year against the cheapest of these.`;
    $("output", host).textContent = n;
  };
  host.innerHTML = `<label class="slide">Counsellors: <output></output><input type="range" min="1" max="100" value="${seats}" aria-label="Number of counsellors"></label><div class="mbars"></div><p class="msave"></p><p class="fine">A year of the others at their published monthly price for each user, checked 26 December 2026. EduCRM runs on the host’s free plan up to about 300 counsellors, then about $5 a month for the whole office.</p>`;
  $("input", host).oninput = (e) => draw(+e.target.value);
  draw(seats);
}
