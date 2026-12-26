# EduCRM tech-stack note

**What it is:** an admissions CRM where counsellors call, message and enrol students without ever seeing a phone number. Built for the TAWG Creatology case at the NOVA '26 AI Hackathon.

| Part | What it uses | Why |
|---|---|---|
| Screens | Plain JavaScript, HTML and CSS. No framework | Nothing to install, and small enough to read line by line |
| Server | Cloudflare Workers | Free up to 100,000 requests a day |
| Data | One SQLite database for each college (Durable Objects) | Colleges are never mixed, and quiet ones cost nothing |
| Live updates | WebSockets | A screen receives only what changed |
| Voice and video | WebRTC, in the browser | No phone bill and no app to install |
| Device keys | WebCrypto, ECDSA P-256 | The browser never gives the private key out |
| Contacts | AES-256-GCM encryption | A copied database shows no number or email |
| Activity log | SHA-256 chain | The check names the entry that was changed or deleted |
| AI summary, optional | Gemma on Cloudflare Workers AI, or any model on the college's own PC (`AI_URL`) | Free up to a daily limit. It never gets a full number or email |
| WhatsApp and email | Meta's Cloud API, a Gmail script | Written and tested. They switch on when a college connects its accounts |
| No cloud, if preferred | workerd, Cloudflare's open-source engine | The same app runs on one PC inside the office |
| Tests | Node's own test runner | 63 tests, 26 of them break-in attempts |

**Simulated in this demo, and labelled on screen:** SMS and phone-line calls. WhatsApp and email are also simulated until an account is connected.

**Use of AI, declared:** Claude (Anthropic) wrote the code, tests, slides, video and documents, directed by the participant. Inside the app, plain rules choose the counsellor, the next step and the ready replies. AI does one thing, when somebody presses the button: it sums up a conversation and drafts a reply, which a person checks.

**Made by others, all open source or free to use:** the Instrument Sans and Libre Caslon Display fonts, qrcode-generator, and Tabler icons in the slides and video.

**Data:** every student in the demo is made up. Phone numbers start with 1, which no Indian mobile number does.
