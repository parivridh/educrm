// Codes from an authenticator app such as Google Authenticator, as the standard describes them (RFC 6238): six digits, a new one every
// 30 seconds. The secret is shown once as a square code and then only ever stored scrambled.
import nodeCrypto from "node:crypto";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const base32 = (bytes) => { let bits = "", out = ""; for (const b of bytes) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i < bits.length; i += 5) out += ABC[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]; return out; };
const plain = (text) => { let bits = ""; for (const c of text) bits += ABC.indexOf(c).toString(2).padStart(5, "0"); return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))); };

export function totp(secret, step) {
  const at = Buffer.alloc(8); at.writeBigUInt64BE(BigInt(step));
  const h = nodeCrypto.createHmac("sha1", plain(secret)).update(at).digest(), i = h[19] & 15;
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1e6).padStart(6, "0");
}
export const secret = () => base32(nodeCrypto.randomBytes(20));
export const link = (key, name) => `otpauth://totp/EduCRM:${encodeURIComponent(name)}?secret=${key}&issuer=EduCRM`;
// Gives back the half minute the code belongs to, or 0. A phone's clock may be off by one step, and no code is taken twice.
export function matches(key, code, used = 0, now = Date.now()) {
  const step = Math.floor(now / 30000);
  for (const s of [step, step - 1, step + 1]) if (s > used && nodeCrypto.timingSafeEqual(Buffer.from(totp(key, s)), Buffer.from(String(code).padEnd(6).slice(0, 6)))) return s;
  return 0;
}
// For the day the phone is lost. Shown once, works once.
export const spare = () => { const abc = "abcdefghjkmnpqrstuvwxyz23456789", s = Array.from({ length: 10 }, () => abc[nodeCrypto.randomInt(abc.length)]).join(""); return s.slice(0, 5) + "-" + s.slice(5); };
