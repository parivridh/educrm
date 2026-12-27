// Every protection in EduCRM on one page, in plain words. Those with a check are tried on this screen, against this office's own
// server, when the manager presses the button. A check only looks: it changes nothing and rings no alarm.
import * as A from "./api.js";

const head = async (name) => (await fetch(location.pathname, { method: "HEAD", cache: "no-store" })).headers.get(name) || "";
// Looks through everything this screen knows for a full phone number or email.
export const readable = (v) => (typeof v === "string" ? /\d{10}/.test(v.replace(/^student:[a-f0-9]{12}$/, "").replace(/[\s().+-]/g, "")) && !/^[a-f0-9]{12,}$/.test(v) || /[\w.+-]+@[\w-]+\.\w+/.test(v) ? 1 : 0 : v && typeof v === "object" ? Object.values(v).reduce((n, x) => n + readable(x), 0) : 0);
// A stranger's script on this page. The browser has to refuse it.
const injected = () => { const s = document.createElement("script"); s.textContent = "window.__in = 1"; document.head.append(s); s.remove(); const ran = !!window.__in; delete window.__in; return !ran; };
const refused = (ask, ...codes) => ask.then(() => false, (e) => codes.includes(e.status));

// What it is, what it means, where to see it, and how to check it from here.
export const GROUPS = [
  ["Getting in", [
    ["Registered computers only", "Each one holds a secret key that even its own browser cannot hand over.", "devices", () => A.sealed()],
    ["A manager approves each new computer", "Both screens must show the same four digits.", "devices"],
    ["Office network only", "The same login from home is refused.", "devices"],
    ["A PIN and a code from a phone", "Knowing the PIN is not enough.", "people"],
    ["Easy PINs are refused", "123456, 111111 and the like never work.", "people"],
    ["Five wrong PINs close the account", "Only a manager opens it again.", "people"],
    ["Office hours and working days", "Outside them the door stays shut.", "rules"],
    ["Access that ends on a date", "For people who help for one season.", "people"],
    ["Signed out when you walk away", "You choose after how many minutes.", "rules", (S) => S.away >= 5 && S.away <= 30],
  ]],
  ["Every request", [
    ["Nothing without signing in", "The server answers strangers with a refusal.", "drill", () => refused(A.open("GET", "/state", null, {}), 401)],
    ["Signed by the computer itself", "A copied login is useless on another machine.", "drill"],
    ["Works once, for seven seconds", "A recorded request cannot be played again.", "drill"],
    ["Roles are checked on the server", "Hiding a button is never the protection.", "people"],
    ["Only our own code runs", "A script smuggled into the page is stopped by the browser.", "", injected],
    ["Cannot be shown inside another website", "So nobody can trick you into a click.", "", async () => /SAMEORIGIN|DENY/i.test(await head("x-frame-options"))],
    ["Always an encrypted connection", "The browser refuses the open kind.", "", () => location.protocol === "https:" || /^(localhost|127\.)/.test(location.hostname)],
    ["Huge requests are turned away", "Before anybody reads them.", "", () => refused(A.open("POST", "/challenge", { x: "x".repeat(21000) }, {}), 413)],
    ["No cookies at all", "Nothing to steal and nothing that follows you.", "", () => document.cookie === ""],
  ]],
  ["What staff can see", [
    ["No phone numbers or emails", "Not one digit, not even for the manager.", "", (S) => !readable({ ...S, files: [], mail: "" })],
    ["Counsellors see their own students", "A colleague’s student stays closed.", "people"],
    ["Only the manager records a fee", "A counsellor or a team lead who tries is refused.", "people"],
    ["Initials, never photos", "A face is personal data too.", ""],
    ["Your name across your screen", "A photo of the screen shows who took it.", "", () => !!document.getElementById("mark")],
    ["The page blurs when you look elsewhere", "It clears when you come back.", ""],
    ["Numbers are stored scrambled", "With AES-256, a different result each time.", "rules"],
    ["Messages and notes are scrambled too", "A stolen database reads as noise.", "rules"],
    ["The key is kept apart from the data", "One without the other opens nothing.", "rules"],
  ]],
  ["Taking data out", [
    ["No export, for anybody", "The manager gets refused as well.", "drill"],
    ["Printing and saving lock the screen", "And the manager hears about it.", "drill"],
    ["A trap file", "“Student numbers backup” is bait. Opening it locks the thief out.", "devices"],
    ["A lock on fast browsing", "Opening many students in a minute closes the screen.", "rules", (S) => S.controls.burst <= 25],
    ["No numbers inside messages", "Also in words, Hindi digits or emoji.", "drill"],
    ["No disguised emails", "“ravi at gmail dot com” is caught.", "drill"],
    ["Calls without showing the number", "A call opens in the browser, and no number appears.", ""],
    ["The AI never gets a name or number", "It reads what was asked, not who asked.", ""],
  ]],
  ["Noticing trouble", [
    ["Every view is logged", "Who, which student, when and on which computer.", "log", (S) => S.auditTotal > 0],
    ["The log cannot be changed unseen", "Each line seals the one before.", "log", async () => (await A.api("POST", "/verify", {})).ok],
    ["This computer remembers the log", "Even a change on the server itself shows.", "log", (S) => !S.forged],
    ["Quiet snooping is reported", "Opened many, helped few.", "overview"],
    ["Your last sign-in is shown", "With one button: “That was not me”.", "me"],
    ["Lock every screen", "One press for the whole office.", "overview"],
    ["Sign everybody out", "All logins end, on every computer.", "people"],
    ["A check of who has access", "Twice a year, and it is noted who did it.", "people"],
    ["A breach report in 72 hours", "Written for you, as the law asks.", "rules"],
  ]],
  ["The student’s rights", [
    ["Consent in their own language", "The exact words they agreed to are kept.", "rules"],
    ["A parent’s yes under 18", "Until then nobody can write to them.", "rules"],
    ["They see and correct their data", "On their own page, at any time.", "rules"],
    ["They say stop, and it stops", "On every channel. Only they can start it again.", "rules"],
    ["They erase it all", "The record, the messages and the documents.", "rules"],
    ["Quiet files erase themselves", "After the time you choose.", "rules"],
    ["Photos lose their hidden location", "Before anyone opens them.", ""],
    ["They see who opened their documents", "And one press tells the manager.", ""],
    ["A forged message is refused", "Every channel asks for a valid signature.", "channels"],
  ]],
];
export const ALL = GROUPS.flatMap(([, list]) => list);
