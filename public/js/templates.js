// Ready messages for WhatsApp, used by the server and by the screens. When a student has not written for 24 hours, WhatsApp lets a
// business send only a wording it has approved before. The server fills in the name, so nothing else can be slipped into one.
export const TEMPLATES = [
  { id: "missed", name: "Sorry we missed you", kind: "utility", text: "Hello {name}, this is {who} from the admissions office. Sorry we missed your call. When is a good time to call you back? You can also ask your question here." },
  { id: "answer", name: "Your answer is ready", kind: "utility", text: "Hello {name}, this is {who} from the admissions office. We have the answer to your question about {course}. Reply here and I will send it to you." },
  { id: "documents", name: "Documents needed", kind: "utility", text: "Hello {name}, your {course} application is waiting for your mark sheets and ID proof. Send them safely from your phone on your private page: {link} {who}, Admissions" },
  { id: "visit", name: "Visit reminder", kind: "utility", text: "Hello {name}, this is a reminder of your campus visit. Reply YES to confirm, or tell us a better day. {who}, Admissions" },
  { id: "hello", name: "Still interested?", kind: "marketing", text: "Hello {name}, are you still thinking about {course}? Ask me anything here, or reply STOP and we will not write again. {who}, Admissions" },
];
// Rupees for one delivered message, before tax: WhatsApp's rates for India since 1 October 2026.
export const PRICE = { utility: 0.115, marketing: 0.8631 };

// Only somebody whose call was missed gets the sorry.
const rang = (l) => !!l.wait && l.wch === "call";
export const offered = (l) => TEMPLATES.filter((t) => t.id !== "missed" || rang(l));
// The one to offer first: papers for someone who has applied, an answer for someone who asked, otherwise a friendly word.
export const suited = (l) => TEMPLATES.find((t) => t.id === (rang(l) ? "missed" : l.stage === "Applied" ? "documents" : l.wait || l.stage === "New" ? "answer" : "hello"));

const words = (l, who, link = "(their private link)") => ({ link, name: l.name.split(" ")[0], course: !l.course || l.course === "Not decided" ? "your course" : l.course, who });
const BLANK = /\{(\w+)\}/g;
export const template = (id, l, who, link) => { const t = TEMPLATES.find((x) => x.id === id), w = words(l, who, link); return t ? t.text.replace(BLANK, (_, k) => w[k]) : ""; };
// The same blanks in the order WhatsApp expects them.
export const blanks = (id, l, who, link) => { const t = TEMPLATES.find((x) => x.id === id), w = words(l, who, link); return [...t.text.matchAll(BLANK)].map((m) => w[m[1]]); };

// What a student agrees to. The office keeps a copy of the exact words with the date, so that it can always show them.
export const AGREE = { desk: "The college may use my number to talk to me about admission.", site: "You may contact me about admission.",
  en: "You may use my details to talk to me about admission. I can erase them at any time.",
  hi: "प्रवेश के बारे में मुझसे बात करने के लिए आप मेरी जानकारी इस्तेमाल कर सकते हैं। मैं इसे कभी भी मिटा सकता/सकती हूँ।",
  kn: "ಪ್ರವೇಶದ ಬಗ್ಗೆ ನನ್ನೊಂದಿಗೆ ಮಾತನಾಡಲು ನನ್ನ ವಿವರಗಳನ್ನು ಬಳಸಬಹುದು. ನಾನು ಯಾವಾಗ ಬೇಕಾದರೂ ಅವನ್ನು ಅಳಿಸಬಹುದು." };

// Where a printed code or a link was put up. It travels in the address as ?from=fair, and only these words are accepted.
export const PLACES = { poster: "Poster", fair: "Education fair", school: "School visit", paper: "Newspaper", social: "Instagram", friend: "Friend or alumni", site: "College website" };

// What the office answers by itself, in English, Hindi and Kannada.
export const REPLIES = {
  stop: { en: "You will not hear from us again. If you change your mind, write START.", hi: "अब हम आपसे संपर्क नहीं करेंगे। मन बदले तो START लिखें।", kn: "ಇನ್ನು ಮುಂದೆ ನಾವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುವುದಿಲ್ಲ. ಮನಸ್ಸು ಬದಲಾದರೆ START ಎಂದು ಬರೆಯಿರಿ." },
  start: { en: "Welcome back. We may write to you again. Write STOP at any time to end it.", hi: "फिर से स्वागत है। अब हम आपको लिख सकते हैं। रोकने के लिए कभी भी STOP लिखें।", kn: "ಮತ್ತೆ ಸ್ವಾಗತ. ಈಗ ನಾವು ನಿಮಗೆ ಬರೆಯಬಹುದು. ನಿಲ್ಲಿಸಲು ಯಾವಾಗ ಬೇಕಾದರೂ STOP ಎಂದು ಬರೆಯಿರಿ." },
  closed: { en: "Thank you for writing. We have your message. Nobody is at the desk right now, and a counsellor will answer you as soon as the office opens.", hi: "लिखने के लिए धन्यवाद। आपका संदेश हमें मिल गया है। अभी डेस्क पर कोई नहीं है। ऑफ़िस खुलते ही काउंसलर आपको जवाब देंगे।", kn: "ಬರೆದಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಸಂದೇಶ ನಮಗೆ ತಲುಪಿದೆ. ಈಗ ಡೆಸ್ಕ್‌ನಲ್ಲಿ ಯಾರೂ ಇಲ್ಲ. ಕಚೇರಿ ತೆರೆದ ಕೂಡಲೇ ಸಲಹೆಗಾರರು ಉತ್ತರಿಸುತ್ತಾರೆ." },
};
// What each blank is called on the manager's list.
export const BLANKS = { name: "name", who: "counsellor", course: "course", link: "private link" };
