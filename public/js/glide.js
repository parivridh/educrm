// Scroll scenes follow the page smoothly. A mouse wheel moves in jumps, and a flick goes too fast to
// see, so the scene eases towards where the page is, and never quicker than a set speed.
const cl = (v) => Math.min(1, Math.max(0, v));
export function glide(host, draw, speed = 0.45) { // speed: how much of the scene can play in one second
  const where = () => { const r = host.getBoundingClientRect(); return { p: cl(-r.top / Math.max(1, r.height - innerHeight)), seen: r.bottom > 0 && r.top < innerHeight }; };
  let at = where().p, last = 0, running = false;
  function frame(now) {
    if (!host.isConnected) return (running = false);
    const dt = Math.min(0.05, last ? Math.max(0, now - last) / 1000 : 1 / 60), { p, seen } = where(), gap = p - at;
    last = now;
    const step = gap * (1 - Math.exp(-dt / 0.16)), most = speed * dt;
    at = !seen || Math.abs(gap) < 0.0005 ? p : at + Math.max(-most, Math.min(most, step));
    draw(at);
    if (at !== p) requestAnimationFrame(frame); else { running = false; last = 0; }
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake);
  draw(at);
  return () => draw(at); // draw the same moment again, after a change of size or theme
}
