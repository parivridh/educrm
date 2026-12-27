// The papers a college asks for, shared by the server and by the screens.
export const PAPERS = { ten: "Class 10 mark sheet", twelve: "Class 12 mark sheet", degree: "Degree mark sheets", id: "ID proof", photo: "Photo" };
// Which ones, for each course. A master's course also needs the degree.
export const needs = (course) => ["ten", "twelve", ...(course === "MBA" ? ["degree"] : []), "id", "photo"];
// How far one has come: asked for, sent and waiting for a look, looks right, asked for again.
export const ASKED = 0, SENT = 1, RIGHT = 2, AGAIN = 3;
export const REASONS = ["Too blurry", "A corner is cut off", "The wrong paper", "Something is covered that we need"];

const small = (kind) => PAPERS[kind].replace(/^(Degree|Photo)/, (w) => w.toLowerCase());
export const listed = (kinds) => { const n = kinds.map(small); return n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n.at(-1); };
// Every paper of one student, in order, with whatever is known about it.
export const papersOf = (l) => [...new Set([...needs(l.course), ...Object.keys(l.docs || {})])].map((kind) => ({ kind, name: PAPERS[kind], ...l.docs?.[kind] }));
export const toCheck = (l) => Object.values(l.docs || {}).filter((d) => d.s === SENT).length;
