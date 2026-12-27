# EduCRM security note

**The rule:** a full phone number or email never leaves the server, for any role. There is no "reveal" button to misuse, because no such request exists.

## What the case asked for

| Asked for | How it works |
|---|---|
| Only registered devices | Each device makes a private key that its browser will not export. A manager approves the device. Every request is signed by that key, works once, and expires after 7 seconds. |
| Only the office network | The server checks the network address on every request. Only IT can change the list of networks. |
| Contacts masked | Fully: not one digit or letter of a number or email is sent to a staff screen. Staff know a student by name and roll number. Calls and messages go through the gateway. |
| Bulk export blocked | There is no export. Trying it, printing or saving the page locks the person out, empties the screen and alerts the manager. Signing in again does not help. |
| Roles | A counsellor sees their own students. The accounts office sees only students who have applied, and only what a fee needs. Anything else is refused by the server and logged. |
| Every view logged | Messages can only be read by opening a student, and opening writes the log. Each entry is sealed (SHA-256) with the one before it, so a check names the entry that was changed or deleted. |

## Controls like the big CRMs sell as extras

| Control | What it does here |
|---|---|
| Encrypted messages | Message and note text is stored with AES-256-GCM, like the numbers. |
| Office hours | The manager sets when counsellors can get in. The server refuses them outside it. |
| Second step at sign-in | A six-digit code from any authenticator app (Google, Microsoft and others). Easy PINs are refused. |
| Student documents | Mark sheets and ID proofs are taken on the student's phone, encrypted, and opened one at a time. Every look is logged, and the student sees who looked. |
| Breach report | One press lists who was affected, tells them, and writes the report the Data Protection Board wants within 72 hours. |
| Old files | Records that go quiet are erased after the time the college chooses, with two days' notice. |

## What else a thief might try

| Attempt | What stops it |
|---|---|
| Copying a login to another laptop | It lacks the device key, so it is refused, and the manager is told. |
| Passing a number inside a message | Stopped both ways, also in words, Indian digits or emoji, or split over several messages. |
| Sending a forged WhatsApp, SMS or email | Every incoming message must carry a valid signature. A forged one is refused before it is read, and logged. |
| Guessing numbers | After 30 wrong guesses in an hour the search stops answering, and the manager is told. |
| Opening every file | More than 15 students in a minute locks the account. Eight in half an hour, with hardly any of them helped, is reported. |
| Taking a photo of the screen | It shows the person's name, computer and time. |
| Typing a known number into the enquiry form | The page never says that the number is known. Each enquiry gets its own private chat, and staff are warned. |

**Encryption:** numbers and emails are stored with AES-256-GCM. The key is kept outside the database. All traffic uses HTTPS.

**DPDP Act:** consent is asked for one stated purpose and stored with its time. For a student under 18, nobody can call or write until a parent agrees on their own phone. On their own page, in three languages, students see what they shared, correct it, stop contact or erase it. Where a number was already on file, staff check with the student first. The log keeps a record number, never a name.

**AI is optional:** it sums up a chat or drafts a reply when asked, and a person approves it. It gets what was said, without numbers, emails, staff notes or the names we know, and staff can read exactly what it was sent. It cannot send or change anything. It runs where the app runs: on Cloudflare, or on one PC inside the college with no cloud at all (`npm run office`).

**Tested:** More than 180 automated tests (`npm test`). The 29 break-in tests also pass on the office PC version. Two AI security reviews of all the code found 8 and then 14 weak spots. All are fixed and were checked again. A manager can press "Attack this office" to send 18 real attacks and watch each one be refused.

**Limits:** the demo uses sample data and a shared PIN. Names are not separately encrypted. A photo cannot be prevented, only traced. An expert can get past the print and copy blocks, which is why numbers never reach the screen. Before real use: single sign-on, provider contracts and an outside security test.
