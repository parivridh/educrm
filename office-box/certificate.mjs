// Makes the HTTPS certificate for this PC, so nothing else has to be installed.
// Browsers only allow device keys, cameras and microphones over HTTPS, also inside an office.
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { isIP } from "node:net";

const der = (tag, ...parts) => {
  const body = Buffer.concat(parts.map((p) => Buffer.from(p))), n = body.length;
  return Buffer.concat([Buffer.from([tag, ...(n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255])]), body]);
};
const seq = (...p) => der(0x30, ...p), bits = (b) => der(0x03, [0], b);
const oid = (id) => {
  const [a, b, ...rest] = id.split(".").map(Number), out = [a * 40 + b];
  for (const n of rest) { const c = [n & 127]; for (let x = n >> 7; x; x >>= 7) c.unshift((x & 127) | 128); out.push(...c); }
  return der(0x06, out);
};
const time = (d) => der(0x17, d.toISOString().slice(2).replace(/[-:T]|\.\d+/g, "")); // for example 261226133000Z
const extension = (id, critical, value) => seq(oid(id), ...(critical ? [der(0x01, [255])] : []), der(0x04, value));
const ipBytes = (ip) => {
  if (!ip.includes(":")) return ip.split(".").map(Number);
  const [head, tail = ""] = ip.split("::"), h = head.split(":").filter(Boolean), t = tail.split(":").filter(Boolean);
  return [...h, ...Array(8 - h.length - t.length).fill("0"), ...t].flatMap((x) => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]);
};
const pem = (label, b) => `-----BEGIN ${label}-----\n${b.toString("base64").replace(/.{64}/g, "$&\n").trimEnd()}\n-----END ${label}-----\n`;

export function makeCertificate(names, days = 800) {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const algorithm = seq(oid("1.2.840.10045.4.3.2")), who = seq(der(0x31, seq(oid("2.5.4.3"), der(0x0c, "EduCRM office box " + randomBytes(3).toString("hex")))));
  const now = Date.now();
  const body = seq(
    der(0xa0, der(0x02, [2])), der(0x02, [1, ...randomBytes(15)]), algorithm, who,
    seq(time(new Date(now - 864e5)), time(new Date(now + days * 864e5))), who,
    publicKey.export({ type: "spki", format: "der" }),
    der(0xa3, seq(
      extension("2.5.29.19", true, seq()), // not allowed to sign for other sites
      extension("2.5.29.15", true, der(0x03, [7, 0x80])),
      extension("2.5.29.37", false, seq(oid("1.3.6.1.5.5.7.3.1"))),
      extension("2.5.29.17", false, seq(...names.map((n) => (isIP(n) ? der(0x87, ipBytes(n)) : der(0x82, n))))),
    )),
  );
  return { cert: pem("CERTIFICATE", seq(body, algorithm, bits(sign("sha256", body, privateKey)))), key: privateKey.export({ type: "pkcs8", format: "pem" }) };
}
