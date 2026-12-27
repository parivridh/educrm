// What would happen if one step went better. Only multiplication of the office's own numbers: each step keeps its share of the one before.
export function whatIf(reach, keep) {
  const out = [reach[0]];
  keep.forEach((k, i) => out.push(out[i] * k));
  return out;
}
export const rates = (reach) => reach.slice(1).map((r, i) => (reach[i] ? r / reach[i] : 0));
