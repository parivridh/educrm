# Going live at a real college

What it takes to move one admissions office onto EduCRM, and what comes after.

## Before the first day

| Needed | Who brings it |
|---|---|
| The office's internet address, or the PC it should run on | IT person |
| A list of staff: name, role, courses and languages | Admissions head |
| The computers that may be used, one approval each | IT person and manager |
| A Gmail inbox for admissions | Admissions head |
| A WhatsApp Business account, for real WhatsApp | College, with Meta |
| An SMS and phone-line provider, with DLT registration for SMS | College |
| The old student list, as Excel or CSV | Admissions head |

## Two weeks

| Days | What happens | Done when |
|---|---|---|
| 1 and 2 | Put the app on the college's own Cloudflare account or office PC. Set the key and the office network. | The manager signs in, and a phone outside the office is refused |
| 3 | Approve each computer. Every person sets a PIN and links an authenticator app. | Everybody signs in at their own desk |
| 4 and 5 | Bring in the old list. Connect Gmail and the website form. | An email and an enquiry both arrive on a timeline |
| 6 to 8 | Two counsellors work in it for real, beside the old way. | Nothing is missed for three days |
| 9 | Connect WhatsApp, then SMS and phone lines when their approvals arrive. | One real message each way |
| 10 | Everybody moves over. The old list is deleted from personal phones and laptops. | Each person signs that they hold no copy |
| 11 to 14 | Watch the reports each evening. Press "Attack this office" once a week. | The first weekly report goes to the head |

## One page for the IT person

- **Runs on:** Cloudflare Workers, or one Windows, Mac or Linux PC with Node 22 (`npm run office`).
- **Opens:** HTTPS only. Staff screens open on the office network only. The student page and the enquiry form are public when the app is hosted.
- **Keeps:** one database for the college. Numbers, emails, messages and documents are encrypted with a key that is stored apart from it.
- **Back up:** on a PC, copy the `office-data` folder and keep the key somewhere else. Cloudflare keeps the last 30 days of every database. Taking one back is a developer's job today: there is no button for it yet.
- **When a laptop is lost:** Security, then remove the computer. It stops working at once.
- **When somebody leaves:** Security, **Manage**, then **Close this account**. Every screen signs out and the students are shared out.
- **When something looks wrong:** Security, then **Start a breach report**.

## What is still simulated

| Works now | Needs an account | Not built yet |
|---|---|---|
| Web chat, email, voice and video in the browser, walk-ins, enquiry form | WhatsApp: written and tested against a stand-in for Meta | SMS and phone-line providers: the screens and the gateway are ready, the provider link is not |

## The first 90 days after the hackathon

| Days | Work |
|---|---|
| 1 to 30 | One real office on it. Connect WhatsApp, SMS and phone lines. Fix what counsellors stumble over. |
| 31 to 60 | An outside security test. Single sign-on for staff. Hindi and Kannada checked by people who speak them. |
| 61 to 90 | Three more colleges, each with its own database. A setup that takes one day instead of two weeks. |
