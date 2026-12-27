/* The chat button for a college's own website. One line on any page: a script tag whose src is this file and whose
   data-office is the office's code. The Channels page writes that line, ready to copy.
   It adds a button and a frame, nothing else. It reads nothing on the page, keeps nothing and sets no cookies.
   Any other button or link with the attribute data-educrm-chat opens the same chat. */
(() => {
  const tag = document.currentScript, { office = "", from = "site", color = "" } = tag?.dataset || {};
  if (!/^[\w-]{12}$/.test(office) || document.getElementById("educrm-chat")) return;
  const home = new URL(tag.src).origin, host = document.createElement("div"), root = host.attachShadow({ mode: "open" });
  host.id = "educrm-chat"; host.style.setProperty("--c", /^#[\da-f]{6}$/i.test(color) ? color : "#2f6df0");
  root.innerHTML = `<style>
    :host{all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483000}
    button{display:flex;align-items:center;gap:9px;height:54px;margin-left:auto;padding:0 20px 0 17px;border:0;border-radius:27px;background:var(--c);color:#fff;box-shadow:0 10px 30px -8px #0008;font:600 15.5px/1 system-ui,sans-serif;cursor:pointer;transition:transform .16s cubic-bezier(.23,1,.32,1)}
    button:hover{transform:translateY(-2px)}button:active{transform:scale(.97)}button:focus-visible{outline:3px solid var(--c);outline-offset:3px}
    svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    i{width:11px;height:11px;margin-left:1px;border-radius:50%;background:#ff4d43;box-shadow:0 0 0 2px #fff}i[hidden]{display:none}
    iframe{position:absolute;right:0;bottom:68px;width:384px;height:min(620px,calc(100vh - 112px));border:0;border-radius:16px;background:#fff;box-shadow:0 24px 70px -18px #000b,0 0 0 1px #0002;transform-origin:100% 100%;visibility:hidden;opacity:0;transform:scale(.95) translateY(10px);transition:opacity .16s,transform .2s cubic-bezier(.23,1,.32,1),visibility 0s .2s}
    .open iframe{visibility:visible;opacity:1;transform:none;transition-delay:0s}
    @media(max-width:480px){:host{right:12px;bottom:12px}iframe{width:calc(100vw - 24px);height:calc(100dvh - 92px)}}
    @media(prefers-reduced-motion:reduce){button,iframe{transition:none}}
  </style><div><iframe title="Chat with admissions" allow="camera; microphone; autoplay"></iframe>
  <button type="button" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11.500H11.500L7 20.500v-4H4z"/><path d="M8 9.500h8M8 12.500h5"/></svg><span>Chat with us</span><i hidden></i></button></div>`;
  const box = root.querySelector("div"), frame = root.querySelector("iframe"), button = root.querySelector("button"), dot = root.querySelector("i");
  const show = (yes) => {
    if (yes && !frame.src) frame.src = `${home}/e/${office}?from=${encodeURIComponent(from)}`; // nothing is loaded before somebody asks for it
    box.className = yes ? "open" : ""; button.setAttribute("aria-expanded", yes); button.querySelector("span").textContent = yes ? "Close" : "Chat with us"; if (yes) dot.hidden = true;
    tell();
  };
  // A message counts as read only while the chat is open, so the chat is told when it is.
  const tell = () => frame.src && frame.contentWindow?.postMessage({ educrm: box.className ? "open" : "shut" }, home);
  frame.onload = tell;
  button.onclick = () => show(!box.className);
  document.addEventListener("click", (e) => { if (e.target.closest?.("[data-educrm-chat]")) { e.preventDefault(); show(true); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && box.className) { show(false); button.focus(); } });
  // The chat only ever tells this page that something new was said, never what.
  addEventListener("message", (e) => { if (e.origin === home && e.source === frame.contentWindow && e.data?.educrm === "new" && !box.className) dot.hidden = false; });
  (document.body || document.documentElement).append(host);
})();
