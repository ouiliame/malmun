/** Small DOM builder. Text is always set as text, so nothing a player types is read as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Record<string, unknown>> = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === false || v === null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'style') e.style.cssText = v as string; else e.setAttribute(k, v === true ? '' : String(v)); }
  e.append(...kids.filter((k): k is Node | string => !!k)); return e;
}
