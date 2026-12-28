type Child = Node | string | null | undefined | false;

/** Builds an element. Text is always inserted as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | ((e: Event) => void)> = {},
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'function') el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, '');
    else if (value !== false) el.setAttribute(key, value);
  }
  el.append(...(children.flat().filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
  return el;
}

export const link = (href: string, text: string) =>
  h('a', { href, target: '_blank', rel: 'noopener' }, text);

export const list = (items: string[]) => h('ul', {}, items.map((item) => h('li', {}, item)));
