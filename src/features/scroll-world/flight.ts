// Day or night flight: the visitor's saved pick, else their clock (night from 18:00 to 06:00).
export const FLIGHT_KEY = "sw-flight";
export type Flight = "day" | "night";

export function pickFlight(): Flight {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(FLIGHT_KEY);
  } catch {}
  const h = new Date().getHours();
  return saved === "day" || saved === "night" ? saved : h >= 18 || h < 6 ? "night" : "day";
}

/*
  The same pick as an inline script, for server-rendered HTML: placed as the first child of an element, it sets
  data-flight on that element while the page is still being parsed, so a night visitor never sees the day colours
  flash first. The element needs suppressHydrationWarning, since React did not render that attribute.
*/
export const PICK_FLIGHT_SCRIPT = `(function(s){var f;try{f=localStorage.getItem("${FLIGHT_KEY}")}catch(e){}if(f!=="day"&&f!=="night"){var h=new Date().getHours();f=h>=18||h<6?"night":"day"}s.parentElement.dataset.flight=f})(document.currentScript)`;
