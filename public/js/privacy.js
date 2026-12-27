// The privacy policy and the small notice about what this browser keeps. Every line here describes what the code really does: change both together.
import { $, icon } from "./ui.js";

const PARTS = [
  ["who", "Who this is for", `<p>EduCRM is an admission desk for colleges. The college decides why student details are collected and is responsible for them. EduCRM stores and protects them for the college.</p><p>This website is a trial built for NOVA ’26. Demo offices contain sample data only. Please do not enter a real student’s details.</p>`],
  ["collect", "What we collect", `<ul><li><b>Students:</b> name, phone number, email, city, language, course, and the messages and call notes shared with the college. The date of consent is saved too.</li><li><b>College staff:</b> name, role, languages, the devices they register, and a log of what they open and change.</li><li><b>People who ask for access:</b> name, work email, role, college, website and the reason for asking.</li></ul>`],
  ["use", "Why we use it", `<p>Student details are used to answer questions about admission, and for nothing else. We do not sell data, show adverts or build advertising profiles.</p>`],
  ["protect", "How it is protected", `<ul><li>Phone numbers and emails are encrypted when they are stored.</li><li>Staff see a name and a roll number, never a phone number or email.</li><li>Staff can only sign in on a registered device, on the office network.</li><li>There is no way to export the student list. Trying to do so locks the screen and alerts the manager.</li></ul>`],
  ["share", "Who else handles it", `<ul><li><b>Hosting:</b> this website runs on Cloudflare. A college can also run EduCRM on its own computer, without any cloud.</li><li><b>Messages and calls:</b> if the college connects WhatsApp or Gmail, those services carry the messages sent through them.</li><li><b>AI help:</b> when staff ask for a draft, the text goes to an AI model with names and contact details replaced first. The model runs on Cloudflare, or on the college’s own computer. A person approves every message.</li></ul>`],
  ["keep", "How long we keep it", `<p>Demo offices delete themselves, with everything in them, after 14 days. Requests for access are cleared about 30 days after they are sent. In a real college, records stay until the student or the college erases them.</p>`],
  ["rights", "Your rights", `<p>These follow India’s Digital Personal Data Protection Act, 2023. On your student page, open <b>My data</b> to:</p><ul><li>see what the college holds about you</li><li>ask for a wrong detail to be corrected</li><li>stop all contact with one button</li><li>withdraw consent and ask for your data to be erased</li></ul><p>For a correction or a complaint, write to the college’s admission office first. For this website, write to <a href="mailto:educrm.admissions@gmail.com">educrm.admissions@gmail.com</a>. If the answer does not settle it, you can go to the Data Protection Board of India.</p>`],
  ["cookies", "Cookies and browser storage", `<p><b>EduCRM does not set any cookies.</b> There are no tracking, advertising or analytics cookies, so there is nothing to accept or refuse. The site does keep a few things in your own browser, because it cannot work without them:</p>
    <table><thead><tr><th>What</th><th>Why</th><th>How long</th></tr></thead><tbody><tr><td>Sign-in and forms you have started</td><td>Keeps you signed in and saves what you typed</td><td>Until you close the tab</td></tr><tr><td>Device key</td><td>Proves this is a registered office computer</td><td>Until you clear your browser</td></tr><tr><td>Your student page or access request</td><td>Lets you come back to it</td><td>Until you clear your browser</td></tr><tr><td>Your choices</td><td>Light or dark, text size, panel widths, messages you have closed</td><td>Until you clear your browser</td></tr></tbody></table><p>You can clear all of it at any time in your browser’s settings.</p>`],
];

export function start() {
  document.title = "Privacy policy | EduCRM";
  $("#app").innerHTML = `<main class="ap pv"><header class="ap-top"><a class="goback" href="/" target="_top" title="Back to the home page" aria-label="Back to the home page">${icon("left")}</a><a class="nav-brand" href="/"><img src="/icon.svg" alt="" width="28" height="28"><span>EduCRM</span></a></header>
    <div class="pv-in"><nav aria-label="On this page">${PARTS.map(([id, h]) => `<a href="#${id}">${h}</a>`).join("")}</nav><article><h1>Privacy policy</h1><p class="pv-date">Last updated 27 December 2026</p>${PARTS.map(([id, h, body]) => `<section id="${id}"><h2>${h}</h2>${body}</section>`).join("")}</article></div></main>`;
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

// One small line on the public pages, until it is closed.
export function notice() {
  try { if (localStorage.getItem("notice") === "ok") return; } catch { return; }
  const el = document.createElement("aside"); el.className = "pv-note"; el.setAttribute("aria-label", "Cookies");
  el.innerHTML = `${icon("shield")}<p><b>No tracking cookies here.</b> We only store what the site needs to work. <a href="/privacy#cookies">Read more</a></p><button class="btn">Okay</button>`;
  $("button", el).onclick = () => { try { localStorage.setItem("notice", "ok"); } catch { /* private window */ } el.remove(); };
  document.body.append(el);
}
