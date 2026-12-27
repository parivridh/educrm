# EduCRM

An admissions CRM where counsellors can call, message and enrol a student without ever seeing the phone number.

Built for the TAWG Creatology case, NOVA '26 AI Hackathon, IIM Bangalore.

![Left: a counsellor presses Export and her screen empties and locks. Right: her manager's screen turns red with her name](docs/heist.gif)

*Left, the counsellor. Right, her manager. Recorded from the running app.*

## See it in one minute

Open the live link and press **Watch it stop a data thief**. The app runs itself: a student asks a question on a phone, the counsellor answers, then tries to steal the list, and the manager catches it. Nothing in it is a recording. It presses the real buttons on three real screens.

Then try to break it:

1. Press **Use the full app**. You get a private office with made-up students, and your browser becomes its first registered device.
2. Sign in as **Ananya** (counsellor) open **Students** and press **Export**. Or press Ctrl K and open the file called "Student numbers backup".
3. Sign in as **Vikram** (manager) and press **Attack this office**. It sends 12 real attacks and shows the server's answer to each.
4. Still as Vikram, press **Try to cheat it** above the audit log. You are the thief: change an entry, delete one, or rewrite the whole log. Then watch the check find it.
5. Open the staff link on your phone. It is refused, because the phone is not a registered office device.

## For judges: five minutes, five marks

The case is scored out of 100. Here is where to look for each part.

| Marks | What to check | How |
|---|---|---|
| Security, 30 | No number can be seen or taken | As Ananya open **Students** and press **Export**. As Vikram open **Security**: the safety checklist, then **What would a thief get?** |
| Omnichannel, 25 | One timeline for every channel | As Ananya open a student. Filter by messages, calls or notes. Press **Simulate** to make a new message arrive. |
| Screen design, 15 | Readable at a glance | Three columns: pick a student, read and reply, plan the next step. Try **Night**, then a phone. |
| Ease of use, 15 | A new counsellor needs no training | **Do this next** names the student to answer. Press **?** for keys, or **Ctrl K** to jump anywhere. |
| Cost, 15 | What it costs a year | **What it costs** on the front page. Move the slider to your number of counsellors. |

<p><img src="public/shots/hero.jpg" width="49%" alt="The counsellor screen: the list of students, the conversation, and the next step"> <img src="public/shots/pipeline.jpg" width="49%" alt="The pipeline: five stages with a card for each student"></p>

## What the case asked for

| Asked for | What we built |
|---|---|
| Student data opens only on registered devices on the office network | Each device holds a private key that its browser never gives out. Every request is signed, works once and expires in seconds. The server checks the network each time. |
| Contacts masked | Completely: no staff screen receives any part of a number or email, for any role. Staff see a roll number instead, such as 26EDU-0042, given at the first enquiry and kept after joining. |
| Bulk export blocked | Export, print and save lock the person out and alert the manager. |
| Every view logged | Opening a student is what writes the log. Entries are sealed to each other, so the check names the exact entry that was changed or deleted. |
| Every channel on one timeline, through one gateway | Calls, WhatsApp, SMS, email, web chat, video, walk-ins and the enquiry form. |
| Lead capture and allocation | Goes to someone at their desk, matched by language, course and workload. The screen says why each student went to each counsellor. An old Excel or CSV list can be brought in: its numbers are hidden on the way in, and cannot come back out. |
| Counselling pipeline | Five stages, follow-up times, one suggested next step and ready replies. Students who are not joining are kept apart, with the reason. |
| Role views | Counsellor, team lead and manager. A manager adds staff, and closes an account the moment someone leaves: every screen signs out and the students are shared out. |

## What we added

![The name on every screen, shown as it looks and brightened; the snooping alert; a changed log entry in red; the student's own page](docs/extras.png)

| | |
|---|---|
| **A name on every screen** | The person's name, the computer and the time lie faintly over everything, so a photo can be traced. Taking them off brings them back and tells the manager. The third time locks the account. |
| **Slow snooping is noticed** | Whoever opens eight students in half an hour and helps hardly any of them is reported. Notes and reminders do not count as help. |
| **Lock every screen** | One press by the manager locks the whole office, and one press opens it again. |
| **A live picture of the office network** | Who is inside, who is asking to join, and who was turned away today. |
| **The student's own page** | In English, Hindi and Kannada: see what I shared, stop contacting me, erase it. If the number was already on file, staff check with the student first, because anyone can type a number. |
| **Catching up in two lines** | Every longer conversation starts with a short summary that follows plain rules. One press asks an AI for a better one and a draft reply. |

## What is real and what is simulated

| | |
|---|---|
| **Works live** | Enquiry form, web chat, voice and video in the browser, walk-ins. Device keys, network check, masking, locks, audit log, allocation, pipeline, the student's own page. |
| **Built, needs an account** | WhatsApp through Meta's Cloud API, and email through any Gmail inbox. Both directions are written and tested against a stand-in provider. They switch on with the settings below. |
| **Needs a model** | The "Ask AI" button. It works by itself once the app is on Cloudflare, and on an office PC it uses a model on that PC. Without one, the plain summary stays. |
| **Simulated and labelled on screen** | SMS and phone-line calls. Also WhatsApp and email until an account is connected. They use the format a provider sends and pass through the same gateway. |

## How it works

![Architecture](docs/architecture.svg)

| Part | File |
|---|---|
| Front door, network address | `src/worker.js` |
| Security gate, database, allocation, live updates | `src/office.js` |
| Channel adapters, masking, leak detection | `src/gateway.js` |
| WhatsApp, Gmail and call relay | `src/providers.js`, `integrations/gmail.gs` |
| What the AI is given, and what is done with its answer | `src/brief.js` |
| Synthetic data seed | `src/seed.js` |
| Screens | `public/` |
| Running on one PC, without a cloud | `office-box/` |

**Tech stack:** plain JavaScript, HTML and CSS; Cloudflare Workers; one SQLite database per college (Durable Objects); WebSockets for live updates; WebRTC for voice and video; WebCrypto for device keys. No framework and no paid service. Bundled open-source files: Instrument Sans, Libre Caslon Display and qrcode-generator.

## Run it

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npm run dev      # http://127.0.0.1:8799
npm test         # 70 tests: break-ins, channels, the student's page, AI, daily work and the office PC
npm run cost     # measures what one action costs (needs npm run dev in another window)
npm run load     # 2,000 students and 60 screens at once (same)
npm run deploy   # to your own Cloudflare account
npm run office   # the whole app on this PC, for the office network only
```

Every new office loads the synthetic seed by itself.

All 18 screens were also put through an automatic accessibility check (axe-core, WCAG 2.1 levels A and AA). It finds nothing to fix.

### Without any cloud

`npm run office` starts the same code on workerd, the open-source engine Cloudflare itself runs. It serves HTTPS to the office network only and keeps the database and its key in `office-data/` on that PC. All 26 break-in tests pass there too. Students outside the building cannot reach such a PC, so a college that wants web enquiries needs the online version or a tunnel for the student pages.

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
| `LIVE_OFFICE` | The one office that may send real messages. |
| `WEBHOOK_SECRET`, `EMAIL_URL` | Connect Gmail. The steps are at the top of `integrations/gmail.gs`. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Connect WhatsApp. Point Meta's webhook at `/hooks/<office>/whatsapp`. |
| `TURN_KEY_ID`, `TURN_KEY_TOKEN` | A Cloudflare relay for voice and video on networks that block direct calls. |
| `AI_URL`, `AI_MODEL` | A model of the college's own. With Ollama on the office PC: `http://localhost:11434/v1/chat/completions` and the model's name. On Cloudflare neither is needed. Take the `ai` line out of `wrangler.jsonc` to have no AI at all. |

## What we measured

| | |
|---|---|
| New enquiry appears on the counsellor's screen | under 0.1 second |
| Manager's alarm after an export attempt | about 0.1 second |
| One action | 1 request, 11 rows read, 2.4 rows written |
| Counsellors the free plan can carry | about 300 (100 actions and 10 new enquiries each a day) |
| 2,000 students, 60 screens, 480 messages in a few seconds | none failed; 95% saved within 0.05 second |
| Changing pages with 2,000 students | under 0.05 second |

All on one computer, so internet travel time comes on top.

## More

- [Security note](docs/security-note.md) ([PDF](docs/security-note.pdf))
- [Tech-stack note](docs/tech-stack.md)
- [Cost per counsellor seat](docs/cost-per-user.xlsx)

## Use of AI

Claude (Anthropic) wrote the code, tests and documents in this repository, directed by the participant.

Inside the app, plain rules choose the counsellor, the next step and the ready replies, so each choice can be explained. AI does one thing, and only when somebody presses the button: it sums up a conversation and drafts a reply. It is given what was said, with full numbers and emails already hidden, the names we know swapped out and staff notes left out. It cannot send, open or change anything. A person reads the draft and decides.
