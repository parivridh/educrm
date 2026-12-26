// Turns an ordinary Gmail inbox into EduCRM's real email channel, at no cost.
// It only reads mail sent to one address, for example yourname+admissions@gmail.com, so the rest of the inbox stays private.
//
// 1. Go to script.google.com, choose New project, and paste this file.
// 2. Project Settings, Script properties, add four:
//      SITE     the live link, for example https://educrm.yourname.workers.dev
//      OFFICE   the 12 letters after /w/ in the staff link
//      SECRET   the same long text as WEBHOOK_SECRET
//      ADDRESS  yourname+admissions@gmail.com
// 3. Run "start" once and allow it. It checks for new mail every minute, 8 AM to 9 PM.
// 4. Deploy, New deployment, Web app, Execute as Me, Who has access Anyone. Put the web address it gives you in EMAIL_URL.

const P = PropertiesService.getScriptProperties().getProperties();

function sign(text) {
  return Utilities.computeHmacSha256Signature(P.OFFICE + "." + text, P.SECRET, Utilities.Charset.UTF_8)
    .map((b) => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}

function start() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("collect").timeBased().everyMinutes(1).create();
  collect();
}

// Student to college.
function collect() {
  const hour = new Date().getHours();
  if (hour < 8 || hour > 20) return;
  for (const thread of GmailApp.search(`to:(${P.ADDRESS}) is:unread newer_than:2d`, 0, 10)) {
    for (const m of thread.getMessages()) {
      if (!m.isUnread()) continue;
      const text = m.getPlainBody().split(/\r?\n(?:On .+wrote:|>)/)[0].trim().slice(0, 4000); // leaves out the quoted older mail
      const raw = JSON.stringify({ id: m.getId(), from: m.getFrom(), subject: m.getSubject(), text });
      const r = UrlFetchApp.fetch(`${P.SITE}/hooks/${P.OFFICE}/email`, { method: "post", contentType: "application/json", payload: raw, headers: { "x-signature": sign(raw) }, muteHttpExceptions: true });
      if (r.getResponseCode() === 200) m.markRead();
    }
  }
}

// College to student. Only EduCRM can use it: each request is signed, fresh, and taken once.
function doPost(e) {
  const { mail, sig } = JSON.parse(e.postData.contents), m = JSON.parse(mail), used = CacheService.getScriptCache();
  if (sign(mail) !== sig || Math.abs(Date.now() - m.ts) > 300000 || used.get(sig)) return ContentService.createTextOutput("refused");
  used.put(sig, "1", 900);
  GmailApp.sendEmail(m.to, m.subject, m.text, { name: "Admissions", replyTo: P.ADDRESS });
  return ContentService.createTextOutput("sent");
}
