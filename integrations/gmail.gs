// Turns an ordinary Gmail account into EduCRM's real email channel, at no cost. Use an account made for the college, not a private one.
// Every office has its own address in it: college+<office>@gmail.com. Mail sent to any other address is left alone.
//
// 1. Go to script.google.com, choose New project, and paste this file. Change SITE below if your link is different.
// 2. Choose "start" at the top and press Run, then allow it. The log shows one long secret: save it as WEBHOOK_SECRET.
// 3. Deploy, New deployment, Web app, Execute as Me, Who has access Anyone. Put the web address it gives you in EMAIL_URL.
// 4. Put the Gmail address in EMAIL_BOX.
//
// To use one plain address for one office instead, add two script properties: OFFICE (the 12 letters after /w/) and ADDRESS.

const SITE = "https://educrm.parivridhalt.workers.dev";
const store = PropertiesService.getScriptProperties(), P = store.getProperties();

function start() {
  if (!P.SECRET) store.setProperty("SECRET", (P.SECRET = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "")));
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("collect").timeBased().everyMinutes(1).create();
  collect();
  console.log("Email is ready. Save this as WEBHOOK_SECRET and show it to nobody:\n" + P.SECRET);
}

function sign(office, text) {
  return Utilities.computeHmacSha256Signature(office + "." + text, P.SECRET, Utilities.Charset.UTF_8)
    .map((b) => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}
const officeOf = (m) => (`${m.getTo()} ${m.getCc()}`.match(/\+([a-z0-9]{12})@/i) || [])[1]?.toLowerCase() || P.OFFICE;

// Student to college: every minute, and at once when somebody is waiting for it.
function collect() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return;
  try {
    for (const thread of GmailApp.search(`${P.ADDRESS ? `to:(${P.ADDRESS}) ` : ""}in:inbox is:unread newer_than:2d`, 0, 15)) {
      for (const m of thread.getMessages()) {
        const office = m.isUnread() && officeOf(m);
        if (!office) continue;
        const text = m.getPlainBody().split(/\r?\n(?:On .+wrote:|>)/)[0].trim().slice(0, 4000); // leaves out the quoted older mail
        const attachments = m.getAttachments().slice(0, 5).map((a) => ({ filename: a.getName().slice(0, 80) })); // names only, never the files
        const raw = JSON.stringify({ id: m.getId(), from: m.getFrom(), subject: m.getSubject(), text, attachments });
        const r = UrlFetchApp.fetch(`${P.SITE || SITE}/hooks/${office}/email`, { method: "post", contentType: "application/json", payload: raw, headers: { "x-signature": sign(office, raw) }, muteHttpExceptions: true });
        if ([200, 400, 404].includes(r.getResponseCode())) m.markRead(); // 404: that office is gone
      }
    }
  } finally { lock.releaseLock(); }
}

// College to student. Only EduCRM can use it: each request is signed, fresh, and taken once.
function doPost(e) {
  const { mail, sig } = JSON.parse(e.postData.contents), m = JSON.parse(mail), used = CacheService.getScriptCache(), say = (t) => ContentService.createTextOutput(t);
  if (!P.SECRET || sign(m.office, mail) !== sig || Math.abs(Date.now() - m.ts) > 300000 || used.get(sig)) return say("refused");
  used.put(sig, "1", 900);
  if (m.check) { collect(); return say("checked"); }
  const from = m.replyTo || P.ADDRESS, how = { name: "Admissions", replyTo: from };
  const last = GmailApp.search(`from:(${m.to}) newer_than:30d`, 0, 5).flatMap((t) => t.getMessages()).filter((x) => x.getFrom().toLowerCase().includes(m.to) && x.getTo().toLowerCase().includes(from.toLowerCase())).pop();
  if (last) last.reply(m.text, how); else GmailApp.sendEmail(m.to, m.subject, m.text, how); // answers in the same thread where there is one
  return say("sent");
}
