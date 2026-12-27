// Where somebody has been inside the office. Each page, tab and student is one step in the browser's own history, so the arrow on the
// page, the arrow of the browser and the back button of a phone all do the same thing. The address never says which student is open.
export function trail(history, who) {
  const here = () => (history.state?.who === who ? history.state : null), text = (x) => JSON.stringify(x);
  let top = here()?.at ?? 0; // a page that was reloaded knows its way back, not its way forward
  return {
    // Returns the place to go back to after a reload.
    begin(place) { const h = here(); if (h) return h.place; top = 0; history.replaceState({ who, at: 0, place }, ""); return null; },
    visit(place) { const h = here(); if (!h || text(h.place) === text(place)) return; history.pushState({ who, at: (top = h.at + 1), place }, ""); },
    get place() { return here()?.place ?? null; },
    get back() { return (here()?.at ?? 0) > 0; },
    get forward() { return !!here() && here().at < top; },
  };
}
