// The first picture is plain SVG and is there at once. The island is built behind it. If it cannot be built, that picture stays, with the reason.
import { start } from "./main";
import type { Store } from "./notebook";
const poster = document.querySelector("#poster") as HTMLElement, note = document.querySelector("#note") as HTMLElement;
/** Browsers may refuse storage (private frames, blocked site data). Then the notebook lasts as long as the page. */
const memory = new Map<string, string>(), store: Store = { get(k) { try { return localStorage.getItem(k); } catch { return memory.get(k) ?? null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { memory.set(k, v); return !(e instanceof DOMException && e.name === "QuotaExceededError"); } } };
const stop = (why: string) => { document.body.classList.add("stopped"); note.textContent = why; note.hidden = false; };
const go = () => {
  const probe = document.createElement("canvas").getContext("webgl2"); if (!probe) return stop("Omanke is drawn with WebGL 2, which is turned off or missing in this browser. Turn on hardware acceleration, or open the page in another browser."); probe.getExtension("WEBGL_lose_context")?.loseContext();
  try { start(store, () => poster.classList.add("gone")); } catch (e) { console.error(e); stop("The island could not be drawn on this device. Reload the page to try again."); }
};
requestAnimationFrame(() => setTimeout(go, 30));
