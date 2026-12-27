// Entry point. Static files are served by Cloudflare for free; only /api and /hooks reach this code.
import { Office } from "./office.js";
import { gated } from "./access.js";
export { Office };

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

const newId = () => {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => alphabet[b % alphabet.length]).join("");
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Other websites may not call the API from a visitor's browser.
    const origin = request.headers.get("origin");
    if (url.pathname.startsWith("/api/") && origin && origin !== url.origin)
      return json({ error: "Requests from other websites are refused." }, 403);
    if (Number(request.headers.get("content-length") || 0) > (url.pathname.startsWith("/hooks/") ? 1e6 : /^\/api\/[a-z0-9]{12}\/me\/paper\//.test(url.pathname) ? 8e5 : 2e4)) return json({ error: "Request too large." }, 413);

    // The visitor's network address comes from Cloudflare, never from the browser.
    const headers = new Headers(request.headers);
    headers.set("x-office-ip", request.headers.get("cf-connecting-ip") || (env.WHERE === "box" ? "0.0.0.0" : "127.0.0.1"));

    if (url.pathname === "/api/health") return json({ ok: true, app: "EduCRM", time: new Date().toISOString() });
    if (url.pathname === "/api/about") return json({ days: Number(env.DEMO_DAYS ?? 14), box: env.WHERE === "box", demo: env.DEMO !== "off", gate: gated(env) });
    // Only this file may give the shared lobby an order, or say that a request opens an office.
    for (const h of ["x-office-create", "x-office-count", "x-office-desk", "x-office-id"]) headers.delete(h);
    const lobby = (path, h, body) => env.OFFICE.get(env.OFFICE.idFromName("lobby")).fetch(new Request(new URL(path, url), { method: "POST", headers: h, body }));
    const ask = url.pathname.match(/^\/api\/access\/(apply|status|check|decide|list|door|knock)$/)?.[1];
    if (ask && request.method === (ask === "list" ? "GET" : "POST")) { headers.set("x-office-desk", ask); return lobby(url.pathname, headers, ask === "list" ? "{}" : await request.text()); }
    // The Gmail script introduces itself here, once. The lobby checks the key with that script before it believes it.
    if (url.pathname === "/hooks/key" && request.method === "POST" && env.EMAIL_BOX && env.EMAIL_URL && !env.WEBHOOK_SECRET) { headers.set("x-office-desk", "link"); return lobby(url.pathname, headers, await request.text()); }
    if (url.pathname === "/api/office" && request.method === "POST") {
      // A shared counter stops one visitor from opening offices without end.
      headers.set("x-office-count", "1");
      const ok = await lobby(url.pathname, headers);
      if (!ok.ok) return ok;
      headers.delete("x-office-count");
      const id = newId(), body = (await request.text()).slice(0, 500);
      if (gated(env)) {
        let pass; try { pass = JSON.parse(body)?.pass; } catch {}
        headers.set("x-office-desk", "enter");
        const yes = await lobby(url.pathname, headers, JSON.stringify({ pass, office: id }));
        if (!yes.ok) return yes;
        headers.delete("x-office-desk");
      }
      headers.set("x-office-create", "1");
      headers.set("x-office-id", id);
      return env.OFFICE.get(env.OFFICE.idFromName(id)).fetch(new Request(url, { method: "POST", headers, body: body || "{}" }));
    }

    const m = url.pathname.match(/^\/(api|hooks)\/([a-z0-9]{12})(\/.*)$/);
    if (!m) return json({ error: "Not found." }, 404);
    headers.set("x-office-id", m[2]);
    return env.OFFICE.get(env.OFFICE.idFromName(m[2])).fetch(new Request(request, { headers }));
  },
};
