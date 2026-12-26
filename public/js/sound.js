// Every sound is made on the spot, so there are no audio files to load.
let host = window; try { if (window.top.location.origin === location.origin) host = window.top; } catch {}
const KEY = "educrm:mute";
export const muted = () => localStorage.getItem(KEY) === "1";
export const mute = (on) => { on ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); if (on) sound("hush"); };
let siren;
export function sound(kind) {
  if (kind === "hush") { clearInterval(siren); siren = null; return; }
  if (muted()) return;
  try {
    const ac = (host.educrmAudio ||= new host.AudioContext()); if (ac.state === "suspended") ac.resume();
    const tone = (f, at, len, { type = "sine", vol = 0.12, to } = {}) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    };
    if (kind === "arrive") { tone(880, 0, 0.18); tone(1318, 0.1, 0.3); }
    if (kind === "block") { tone(210, 0, 0.16, { to: 70, vol: 0.28, type: "triangle" }); tone(1760, 0.02, 0.12, { vol: 0.035 }); }
    if (kind === "tick") tone(1500, 0, 0.05, { type: "square", vol: 0.02 });
    if (kind === "win") [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.45, { type: "triangle" }));
    if (kind === "open") { for (let i = 0; i < 7; i++) tone(1900, i * 0.055, 0.03, { type: "square", vol: 0.03 }); tone(70, 0.4, 0.7, { to: 140, vol: 0.25, type: "triangle" }); }
    if (kind === "slam") { tone(120, 0.3, 0.6, { to: 34, vol: 0.6, type: "triangle" }); tone(2400, 0.32, 0.09, { type: "square", vol: 0.05, to: 700 }); tone(1500, 0.62, 0.05, { type: "square", vol: 0.06 }); }
    if (kind === "ring") { clearInterval(siren); let n = 0; const beat = () => { for (const at of [0, 0.45]) { tone(440, at, 0.36, { vol: 0.08 }); tone(480, at, 0.36, { vol: 0.08 }); } if (++n > 12) sound("hush"); }; beat(); siren = setInterval(beat, 2600); }
    if (kind === "alarm") { clearInterval(siren); let n = 0; const beat = () => { tone(740, 0, 0.26, { type: "sawtooth", vol: 0.07 }); tone(988, 0.27, 0.26, { type: "sawtooth", vol: 0.07 }); if (++n > 5) sound("hush"); }; beat(); siren = setInterval(beat, 720); }
  } catch {}
}
