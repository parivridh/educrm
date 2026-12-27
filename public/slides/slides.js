// Ten slides one under the other, then the film. An invitation in the address of this page is passed on to the links into the app.
const SAYS = ["Reach every student and never see a phone number", "Same student list, nothing to steal", "Watch someone try to steal the list", "Every rule in the case, met and attacked", "And we went past what the case asked", "Every channel, one student, one timeline", "The app says what to do next", "₹0 a seat for up to 240 counsellors", "Small enough to check, line by line", "What I would do in three months at TAWG"];
document.querySelector("#deck").innerHTML = SAYS.map((t, i) => `<figure><img src="/slides/${i + 1}.webp" width="1920" height="1080" alt="Slide ${i + 1}: ${t}" ${i > 1 ? 'loading="lazy"' : ""}><figcaption>${i + 1} of ${SAYS.length}</figcaption></figure>`).join("") +
  `<section id="video"><h2>The three-minute video</h2><video controls playsinline preload="none" poster="/slides/video.jpg" src="/slides/EduCRM-video.mp4"></video></section>`;
const invite = /^#invite=[\w-]{4,60}$/.exec(location.hash)?.[0];
if (invite) for (const a of document.querySelectorAll("[data-live]")) a.href = "/" + invite;
