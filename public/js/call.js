// Call and video window. With the student's page open, voice and video are real and run
// straight between the two browsers. Otherwise the call is simulated and labelled so.
import { $, $$, esc, icon, calm } from "./ui.js";
const DIRECT = [{ urls: "stun:stun.cloudflare.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];

export function peer(send, ice, { onStream, onEnd }) {
  const pc = new RTCPeerConnection({ iceServers: ice?.length ? ice : DIRECT }); let queue = [];
  pc.onicecandidate = (e) => e.candidate && send({ ice: e.candidate });
  pc.ontrack = (e) => onStream(e.streams[0]);
  pc.onconnectionstatechange = () => ["failed", "closed"].includes(pc.connectionState) && onEnd(pc.connectionState);
  return {
    pc,
    async offer() { await pc.setLocalDescription(await pc.createOffer()); send({ sdp: pc.localDescription }); },
    async signal(d) {
      if (d.sdp) {
        await pc.setRemoteDescription(d.sdp);
        for (const c of queue) await pc.addIceCandidate(c).catch(() => {});
        queue = [];
        if (d.sdp.type === "offer") { await pc.setLocalDescription(await pc.createAnswer()); send({ sdp: pc.localDescription }); }
      } else if (d.ice) pc.remoteDescription ? await pc.addIceCandidate(d.ice).catch(() => {}) : queue.push(d.ice);
    },
  };
}
export const camera = async (video = true) => {
  const audio = { echoCancellation: true, noiseSuppression: true };
  if (video) try { return await navigator.mediaDevices.getUserMedia({ video: { width: 640 }, audio }); } catch {}
  return navigator.mediaDevices.getUserMedia({ audio });
};
// The bars follow the other person's voice.
export function voice(stream, bars) {
  if (calm || !stream.getAudioTracks().length) return () => {};
  const ac = new AudioContext(), an = ac.createAnalyser(), bins = new Uint8Array(64);
  an.fftSize = 128; an.smoothingTimeConstant = 0.75; ac.createMediaStreamSource(stream).connect(an);
  let on = true;
  (function f() { if (!on) return; an.getByteFrequencyData(bins); bars.forEach((b, i) => (b.style.transform = `scaleY(${1 + (bins[2 + i] / 255) * 9})`)); requestAnimationFrame(f); })();
  return () => { on = false; ac.close(); };
}
export const wave = `<div class="cb-wave" aria-hidden="true">${"<i></i>".repeat(24)}</div>`;

let current = null;
export const onSignal = (id, data) => current?.id === id && current.signal(data);

export async function startCall({ lead, channel, talk = "", line, relay, finish, fail }) {
  if (current) return;
  const real = lead.online, video = channel === "video", what = video ? "video" : "call";
  const el = document.createElement("aside");
  el.className = `callbox corners ${real ? "real" : ""}`; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", `${channel} with ${lead.name}`);
  el.innerHTML = `<div class="cb-top"><span class="cb-state">${real ? "Ringing their page…" : "Connecting through the college number…"}</span>${real ? "" : `<em class="sim">Simulated</em>`}</div>
    ${real && video ? `<div class="cb-video"><video id="rv" autoplay playsinline></video><video id="lv" autoplay playsinline muted></video></div>` : wave + (real ? `<audio id="rv" autoplay></audio>` : "")}
    <b class="cb-name">${esc(lead.name)}</b><p>${real ? `This ${what} runs straight between the two browsers. No phone number, no charge.` : `Roll no. ${esc(lead.roll)}. You and the student both see only the college number.`}</p>${talk}
    <div class="cb-end"><span class="cb-time">0:00</span><button class="btn red" id="hang">${icon("call")} End ${what}</button></div>`;
  document.body.append(el);
  let t0 = 0, stream, p, hush, ended = false;
  const begin = () => { if (!t0 && !ended) { t0 = Date.now(); $(".cb-state", el).textContent = "Connected"; el.classList.add("on"); } };
  const tick = setInterval(() => { if (t0) { const s = Math.floor((Date.now() - t0) / 1000); $(".cb-time", el).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; } }, 500);
  const stop = (save = true, theirs = false) => {
    if (ended) return; ended = true; clearInterval(tick); hush?.();
    const secs = t0 ? Math.round((Date.now() - t0) / 1000) : 0;
    if (real) line.send({ t: "rtc", id: lead.id, data: { bye: 1 } });
    p?.pc.close(); stream?.getTracks().forEach((x) => x.stop()); el.remove(); current = null;
    if (save && t0) finish({ channel, seconds: secs, real }, theirs ? `The student ended the ${what}. Saved to the timeline` : "Saved to the timeline");
  };
  $("#hang", el).onclick = () => stop();
  current = { id: lead.id, stop, signal: async (d) => {
    if (d.bye) { if (!t0) fail("The student did not pick up."); return stop(true, true); }
    if (d.ready) return p.offer();
    p?.signal(d);
  } };
  if (!real) return setTimeout(begin, 1400);
  try { stream = await camera(video); } catch { fail(`Allow the ${video ? "camera or " : ""}microphone first, then try again.`); return stop(false); }
  if (ended) return stream.getTracks().forEach((x) => x.stop());
  if (video) $("#lv", el).srcObject = stream;
  const ice = await relay(); if (ended) return;
  p = peer((data) => line.send({ t: "rtc", id: lead.id, data }), ice, {
    onStream: (s) => { $("#rv", el).srcObject = s; begin(); if (!video) { hush?.(); hush = voice(s, $$(".cb-wave i", el)); } },
    onEnd: (st) => { if (st === "failed") { fail(`The two networks blocked the ${what}. Try the same Wi-Fi.`); stop(); } },
  });
  stream.getTracks().forEach((x) => p.pc.addTrack(x, stream));
  line.send({ t: "rtc", id: lead.id, data: { ring: channel } });
}
export const dropCall = () => current?.stop(false);
