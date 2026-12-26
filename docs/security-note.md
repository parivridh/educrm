# EduCRM security note

**The rule:** a full phone number or email never leaves the server, for any role. There is no "reveal" button to misuse, because no such request exists.

## What the case asked for

| Asked for | How it works |
|---|---|
| Only registered devices | Each device makes a private key that its browser will not export. A manager approves the device. Every request is signed by that key, works once, and expires after 7 seconds. |
| Only the office network | The server checks the network address on every request. Only IT can change the list of networks. |
| Contacts masked | Fully: not one digit or letter of a number or email is sent to a staff screen. Staff know a student by name and roll number. Calls and messages go through the gateway. |
| Bulk export blocked | There is no export. Trying it, printing or saving the page locks the person out, empties the screen and alerts the manager. Signing in again does not help. |
| Every view logged | Messages can only be read by opening a student, and opening writes the log. Each entry is sealed (SHA-256) with the one before it, so a check names the entry that was changed or deleted. The manager's computer remembers the newest seal, so a log that was rewritten as a whole shows too. |

## Controls like the big CRMs sell as extras

| Control | What it does here |
|---|---|
| Encrypted messages | Message and note text is stored with AES-256-GCM, like the numbers. |
| Change history | Every change to a student is kept with the old value, who made it and when. Numbers only show as changed. |
| Office hours | The manager sets when counsellors can get in. The server refuses them outside it. |
| Opening limit | The manager chooses how many students can be opened in a minute before a screen locks. |
| Safety check | A score out of 100, worked out from the office's real settings. |
| Second steps at sign-in | In demo offices, a manager's yes and a one-time code, shown on drawn phones. A real college still needs these wired to real phones. |

## What else a thief might try

| Attempt | What stops it |
|---|---|
| Copying a login to another laptop | It lacks the device key, so it is refused, and the manager is told. |
| Passing a number inside a message | Stopped both ways, also in words, Indian digits or emoji, or split over several messages. |
| Guessing numbers | After 30 wrong guesses in an hour the search stops answering, and the manager is told. |
| Opening every file | More than 15 students in a minute locks the account. |
| Opening files slowly | Eight in half an hour with hardly any of those students helped is reported. Notes do not count as help. |
| Taking a photo of the screen | It shows the person's name, computer and time. Taking those off is reported, and the third time locks the account. |
| Looking for a list to steal | A fake file called "Student numbers backup" is a trap. Opening it locks the account. |
| Leaving the job with the list | The account closes at once on every screen, and the students go to colleagues. |
| Hiding tracks in a full log | Alerts are kept apart, so other entries cannot push them out of sight. |
| Typing a known number into the enquiry form | The page never says that the number is known. Each enquiry gets its own private chat, and staff are warned. |

**Encryption:** numbers and emails are stored with AES-256-GCM. The key is kept outside the database. All traffic uses HTTPS.

**DPDP Act:** consent is asked for one stated purpose and stored with its time. On their own page, in three languages, students see what they shared, stop contact or erase it. Where a number was already on file, staff check with the student first. The log keeps a record number, never a name.

**AI is optional:** one press sums up a conversation. The AI gets what was said, without numbers, emails, staff notes or the names we know. It cannot send or change anything. It runs where the app runs: on Cloudflare, or on the college's own PC.

**No cloud, if a college prefers:** `npm run office` runs the same app on one PC inside the building.

**Tested:** More than 70 automated tests. The 26 break-in tests also pass on the office PC version. Two AI security reviews of all the code found 8 and then 14 weak spots. All are fixed and were checked again. A manager can press "Attack this office" to send 12 real attacks and watch each one be refused.

**Limits:** the demo uses made-up students and a shared PIN. Names are not separately encrypted. A photo cannot be prevented, only traced. An expert who takes the browser apart can get past the name on the screen and the print and copy blocks, which is why numbers are masked first. Before real use: single sign-on, provider contracts and an outside security test.
