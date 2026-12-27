// Asks for every file a page needs at the same moment. Without it the browser finds them one after another, and the page stays
// empty for longer. test/speed.test.mjs fails if a page starts to use a file that is not listed here.
{
  const FILES = {
    "": "home ui api apply needs insights templates sound halftone blossom show caution iso hire boss pins learn",
    "w": "door ui insights templates sound tiles api",
    "desk": "desk learn caution sash anim call road drill manage sheet shield channels today minds counsel writer guide boss qrcode.mjs watch table calendar sky lively queue trail iq nudge pipeline ask reports charts side scenes funnel hub custom yearly pins lost whatif inbox brief paperdesk papers when frontdesk fees secure rights protect waiting blossom tools",
    "e": "student ui api call sound words insights templates mypapers papers",
    "site": "site ui templates api qrcode.mjs",
    "stage": "stage ui sound",
    "apply": "apply ui api needs insights templates sound",
    "privacy": "privacy ui",
  };
  const page = location.pathname.split("/")[1];
  const ask = (list) => document.head.append(...list.split(" ").map((f) => Object.assign(document.createElement("link"), { rel: "modulepreload", href: "/js/" + (f.includes(".") ? f : f + ".js") })));
  ask(FILES[{ poster: "site", review: "apply" }[page] ?? page] ?? FILES[""]);
  // The office itself comes when the sign-in page is there, so that it does not slow that page down.
  if (page === "w") addEventListener("door", () => ask(FILES.desk), { once: true });
}
