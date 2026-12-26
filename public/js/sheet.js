// Reads an Excel or CSV file inside the browser, without any library. Nothing is uploaded here.
const utf8 = new TextDecoder();

// An Excel file is a zip of small XML files.
async function unzip(buf) {
  const v = new DataView(buf), files = new Map();
  let end = buf.byteLength - 22; while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("This file could not be read. Save it as .xlsx or .csv and try again.");
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    const packed = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true), head = v.getUint32(at + 42, true);
    const start = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true), raw = new Uint8Array(buf, start, size);
    files.set(utf8.decode(new Uint8Array(buf, at + 46, n)), async () => utf8.decode(packed ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer() : raw));
    at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return files;
}
async function excel(buf) {
  const zip = await unzip(buf), xml = async (name) => (zip.has(name) ? new DOMParser().parseFromString(await zip.get(name)(), "application/xml") : null);
  const text = (el) => [...el.getElementsByTagName("t")].map((t) => t.textContent).join("");
  const shared = [...((await xml("xl/sharedStrings.xml"))?.getElementsByTagName("si") || [])].map(text);
  const first = [...zip.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))[0];
  const sheet = first && (await xml(first)); if (!sheet) throw new Error("This Excel file has no sheet in it.");
  return [...sheet.getElementsByTagName("row")].map((r) => {
    const row = [];
    for (const c of r.getElementsByTagName("c")) {
      const col = [...(c.getAttribute("r") || "").replace(/\d/g, "")].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1, v = c.getElementsByTagName("v")[0]?.textContent ?? "", type = c.getAttribute("t");
      row[col < 0 ? row.length : col] = type === "s" ? shared[v] ?? "" : type === "inlineStr" ? text(c) : /^\d+(\.\d+)?E\+?\d+$/i.test(v) ? String(Number(v)) : v;
    }
    return Array.from(row, (x) => String(x ?? "").trim());
  });
}
export function csv(text) {
  text = text.replace(/^\ufeff/, "");
  const line = text.split(/\r?\n/, 1)[0], sep = [",", ";", "\t"].sort((a, b) => line.split(b).length - line.split(a).length)[0], rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows;
}

const HEAD = { name: /name|student/i, phone: /phone|mobile|contact|whats|number/i, email: /mail/i, course: /course|program|stream|interest/i, lang: /lang/i, city: /city|town|place|location/i };
const digits = (x) => (x || "").replace(/\D/g, "").length;
// Works out which column is which, from the headings or, without headings, from what is in them.
export function students(rows) {
  rows = rows.filter((r) => r.some(Boolean));
  const top = rows.slice(0, 5).findIndex((r) => r.some((c) => HEAD.phone.test(c) && !digits(c)) && r.some((c) => HEAD.name.test(c) && !digits(c))), at = {}, body = rows.slice(top + 1);
  if (top >= 0) for (const [k, test] of Object.entries(HEAD)) { const i = rows[top].findIndex((c, i) => test.test(c) && !/father|mother|parent|guardian/i.test(c) && !Object.values(at).includes(i)); if (i >= 0) at[k] = i; }
  else {
    const width = Math.max(0, ...rows.map((r) => r.length)), score = (test) => { const n = Array.from({ length: width }, (_, i) => body.filter((r) => test(r[i] || "")).length), m = Math.max(0, ...n); return m ? n.indexOf(m) : -1; };
    at.phone = score((c) => digits(c) >= 10 && digits(c) <= 13); at.email = score((c) => /@/.test(c)); at.name = score((c) => /^[\p{L} .'-]{3,}$/u.test(c));
  }
  if (!(at.name >= 0 && at.phone >= 0)) throw new Error("No name and phone columns were found. Give the columns headings such as Name and Phone.");
  return { found: Object.keys(HEAD).filter((k) => at[k] >= 0), rows: body.map((r) => Object.fromEntries(Object.keys(HEAD).filter((k) => at[k] >= 0).map((k) => [k, (r[at[k]] || "").slice(0, 120)]))) };
}
export async function read(file) {
  if (file.size > 12e6) throw new Error("This file is too large. Split it into smaller files.");
  const buf = await file.arrayBuffer(), zip = new Uint8Array(buf, 0, 2);
  return students(zip[0] === 0x50 && zip[1] === 0x4b ? await excel(buf) : csv(utf8.decode(buf)));
}
