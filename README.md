# EduCRM

An admissions CRM where counsellors can call, message and enrol a student without ever seeing the phone number.

Built for the TAWG Creatology case, NOVA '26 AI Hackathon, IIM Bangalore.

![Left: a counsellor presses Export and her screen empties and locks. Right: her manager's screen lights up with her name](docs/heist.gif)

*Left, the counsellor. Right, her manager. Recorded from the running app, with sample data.*

## See it in one minute

Open the live link and press **Watch it stop a data thief**. The app runs itself: a student asks a question on a phone, the counsellor answers, then tries to take the list, and the manager catches it. It presses the real buttons on three real screens.

## Try it yourself

Use the **invitation link** that came with this entry. It opens a private demo office filled with sample data, and your browser becomes its first registered device. Without an invitation a visitor has to apply, and a person approves them.

Pick a person and press **Sign in**: **Vikram** (manager), **Ananya** (counsellor) or **Kavita** (team lead). Home then shows **Five things to try**, one for each part of the score:

| Marks | Where to look |
|---|---|
| Security, 30 | As Vikram: **Security**, then **Attack this office**. It sends 18 real attacks and shows the server's answer to each. In **Activity log**, press **Try to cheat it** and change the record yourself. As Ananya: **Students**, then **Export**. |
| Omnichannel, 25 | **Channels**, then **Send a test**, sends a WhatsApp, a call with its transcript, an email, an SMS, a web chat and a forged message, and shows each step it goes through. Or email the office from your own phone and answer it from the CRM. **Works by itself**, then **Try it**, follows up quiet students on its own. |
| Screen design, 15 | **Pipeline**: move a student along. Switch between Light and Dark at the top right, then open it on a phone. |
| Ease of use, 15 | **Home** says who to answer first, and why. Type rough words in the chat, press **Write it for me**, and check the draft before it goes. Press **Ctrl K** to find anything. |
| Cost, 15 | **Reports**, then **Cost**: move the slider for your team, and see what 1,000 applicants cost in messages. |

<p><img src="public/shots/timeline-night.jpg" width="49%" alt="The inbox: students waiting, one conversation across channels, and a suggested reply"> <img src="public/shots/pipeline-night.jpg" width="49%" alt="The pipeline: five stages with a card for each student"></p>

## What the case asked for

| Asked for | What we built |
|---|---|
| Student data opens only on registered devices on the office network | Each device holds a private key that its browser never gives out. Every request is signed, works once and expires in seconds. The server checks the network each time. |
| Contacts masked | Completely: no staff screen receives any part of a number or email, for any role. Staff see a roll number instead, such as 26EDU-0042, given at the first enquiry and kept after joining. |
| Bulk export blocked | There is no export. Trying it, printing or saving locks the person out and alerts the manager. |
| Every view logged | Opening a student is what writes the log. Entries are sealed to each other, so the check names the exact entry that was changed or deleted. |
| Every channel on one timeline, through one gateway | Calls, WhatsApp, SMS, email, web chat, video, walk-ins and the enquiry form. Each message must carry a valid signature; a forged one is refused before anyone reads it, and logged. |
| Lead capture and allocation | Goes to someone at their desk, matched by language, course and workload. The screen says why each student went to each counsellor. An old Excel or CSV list can be brought in: its numbers are hidden on the way in, and cannot come back out. |
| Counselling pipeline | Five stages, follow-up times, one suggested next step and ready replies. Students who are not joining are kept apart, with the reason. |
| Everyday tools | A to-do list of your own, a call list with the most urgent first, a fee plan that goes straight into a message, the seats left in each course with who to offer them to, monthly targets, a day report that counts itself, and a notice board. Anything a student asked can be dragged onto the next follow-up. |
| Role views | Counsellor, team lead and manager. Only the manager records a fee. A manager adds staff, and closes an account the moment someone leaves: every screen signs out and the students are shared out. |

## What we added

![Left: the security page with its safety check. Right: 18 attacks on the office, all refused](docs/extras.png)

| | |
|---|---|
| **A name on every screen** | The person's name, the computer and the time lie faintly over everything, so a photo can be traced. Taking them off brings them back and tells the manager. The third time locks the account. |
| **Authenticator app sign-in** | A second step with any authenticator app. Easy PINs are refused, and a lost phone is sorted out by the manager. |
| **Documents** | Mark sheets and ID proofs, taken on the student's own phone, checked one by one. The student sees who looked at them. |
| **A parent's yes** | For a student under 18, nobody can call or write until a mother, father or guardian agrees on their own phone. |
| **Rules that work by themselves** | An unanswered student moves to somebody who is free, a quiet one gets a friendly word, and a campus visit gets a reminder. |
| **A breach report in one press** | Who was affected, a message to each of them, and the report for the Data Protection Board, against a 72-hour clock. |
| **Slow snooping is noticed** | Whoever opens eight students in half an hour and helps hardly any of them is reported. Notes and reminders do not count as help. |
| **Lock every screen** | One press by the manager locks the whole office, and one press opens it again. |
| **A live picture of the office network** | Who is inside, who is asking to join, and who was turned away today. |
| **The student's own page** | In English, Hindi and Kannada: see what I shared, correct it, stop contacting me, erase it. If the number was already on file, staff check with the student first, because anyone can type a number. |
| **AI that drafts, people who send** | It can sum up a chat, turn rough words into a polite reply, or draft an answer for everyone waiting. A person approves each one. It never gets a number or an email, and staff can read exactly what it was sent. |
| **What to fix first** | Reports count why students leave, which questions nobody answered what one more counsellor would change, and how full each course is. |
| **No tracking** | The site sets no cookies at all. `/privacy` explains what is kept, in plain words. |

## What is real and what is simulated

| | |
|---|---|
| **Works live** | Enquiry form, web chat, voice and video in the browser, walk-ins. Device keys, network check, masking, locks, audit log, allocation, pipeline, the student's own page. |
| **Real email** | One Gmail inbox serves every office, and each office has its own address in it. Write to it from any inbox and the message lands on the timeline; the reply reaches the sender. A demo office only answers people who wrote to it, 20 times a day at most. |
| **Built, needs an account** | WhatsApp through Meta's Cloud API. Both directions are written and tested against a stand-in provider. It switches on with the settings below. |
| **Needs a model** | Summaries and drafts. They work by themselves on Cloudflare, and on an office PC they use a model on that PC. Without one, plain rules write both. |
| **Simulated and labelled on screen** | SMS and phone-line calls. Also WhatsApp until an account is connected. They use the format a provider sends and pass through the same gateway. |

## How it works

![Architecture](docs/architecture.svg)

| Part | File |
|---|---|
| Front door, network address | `src/worker.js` |
| Security gate, database, allocation, live updates | `src/office.js` |
| Authenticator codes, breach report, erasing old files | `src/totp.js`, `src/guard.js` |
| Documents | `src/papers.js` |
| Rules that work by themselves | `src/rules.js` |
| Channel adapters, masking, leak detection | `src/gateway.js` |
| WhatsApp, Gmail and call relay | `src/providers.js`, `integrations/gmail.gs` |
| What the AI is given, and what is done with its answer | `src/brief.js` |
| Sample data seed | `src/seed.js` |
| Screens | `public/` |
| Running on one PC, without a cloud | `office-box/` |

**Tech stack:** plain JavaScript, HTML and CSS; Cloudflare Workers; one SQLite database per college (Durable Objects); WebSockets for live updates; WebRTC for voice and video; WebCrypto for device keys. No framework and no paid service. Bundled open-source files: Instrument Sans, Libre Caslon Display and qrcode-generator.

## Run it

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npm run dev      # http://127.0.0.1:8799
npm test         # more than 180 tests: break-ins, channels, email, roles, AI, daily work and the office PC
npm run cost     # measures what one action costs (needs npm run dev in another window)
npm run load     # 2,000 students and 60 screens at once (same)
npm run deploy   # to your own Cloudflare account
npm run office   # the whole app on this PC, for the office network only
```

Every new office loads the sample data by itself. All of it is invented: phone numbers start with 1, which no Indian mobile number does.

Twenty-three screens, each in Light and Dark, were also put through an automatic accessibility check (axe-core, WCAG 2.1 levels A and AA). It finds nothing to fix.

### Without any cloud

`npm run office` starts the same code on workerd, the open-source engine Cloudflare itself runs. It serves HTTPS to the office network only and keeps the database and its key in `office-data/` on that PC. All 29 break-in tests pass there too. Students outside the building cannot reach such a PC, so a college that wants web enquiries needs the online version or a tunnel for the student pages.

### Settings

Set them with `npx wrangler secret put NAME`. All are optional except the first.

| Name | What it does |
|---|---|
| `MASTER_KEY` | Encrypts every number and email. Any long random text. Set it before opening an office with real data. |
| `OFFICE_NETS` | The office networks, for example `203.0.113.7 198.51.100.0/24`. Without it, an office uses the network it was opened on. |
| `DEMO` | `off` opens real offices: empty, with one manager whose PIN is shown once. The simulator and the shared demo PIN stop working, so in an office opened before that, change your PIN first. |
| `COLLEGE_CODE` | The college’s short form in roll numbers, such as `EDU` in 26EDU-0042. |
| `DEMO_DAYS` | Days until an office deletes itself. 14 if not set, 0 to keep it. |
| `GATE` | On the public website an office opens only with an approved application or an invitation. `off` lets anyone open one, as `npm run dev` does. |
| `INVITE_HASH`, `INVITE_UNTIL` | The SHA-256 of the invitation code (capitals and digits only), and the day it stops working. |
| `REVIEW_HASH` | The SHA-256 of the key that opens `/review`, where applications are approved or refused. |
| `LIVE_OFFICE` | The one office that may send real WhatsApp messages. |
| `EMAIL_URL`, `EMAIL_BOX` | Connect Gmail. The script makes its own key and hands it over, so nobody copies a secret. The steps are at the top of `integrations/gmail.gs`. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Connect WhatsApp. Point Meta's webhook at `/hooks/<office>/whatsapp`. |
| `TURN_KEY_ID`, `TURN_KEY_TOKEN` | A Cloudflare relay for voice and video on networks that block direct calls. |
| `AI_URL`, `AI_MODEL` | A model of the college's own. With Ollama on the office PC: `http://localhost:11434/v1/chat/completions` and the model's name. On Cloudflare neither is needed. Take the `ai` line out of `wrangler.jsonc` to have no AI at all. |

## What we measured

| | |
|---|---|
| New enquiry appears on the counsellor's screen | under 0.1 second |
| Manager's alarm after an export attempt | about 0.1 second |
| One action | 1 request, 11 rows read, 2.9 rows written |
| Counsellors the free plan can carry | about 240 (100 actions and 10 new enquiries each a day) |
| 2,000 students, 60 screens, 480 messages in a few seconds | none failed; 95% saved within 0.05 second |
| Changing pages with 2,000 students | under 0.05 second |
| Student page on a slow phone (1.6 Mbit/s, a processor slowed four times) | words on screen in 2.2 seconds, about 200 KB in all |

All on one computer, so internet travel time comes on top.

## More

- [Slides and the three-minute video](https://educrm.parivridhalt.workers.dev/slides/)
- [Security note](docs/security-note.md) ([PDF](docs/security-note.pdf))
- [Tech-stack note](docs/tech-stack.md)
- [Going live at a real college](docs/going-live.md): the two-week plan, a page for the IT person, and what comes next
- [Cost per counsellor seat](docs/cost-per-user.xlsx)

## Use of AI

Claude (Anthropic) wrote the code, tests, slides, video and documents, directed by the participant. The voice in the video is AI too: Kokoro, an open-source model (Apache 2.0).

Inside the app, plain rules choose the counsellor, the next step and the ready replies, so each choice can be explained. AI writes only when somebody presses a button: it sums up a conversation, drafts a reply or tidies rough words. It is given what was said, with full numbers and emails already hidden, the names we know swapped out and staff notes left out. It cannot send, open or change anything. A person reads the draft and decides.
