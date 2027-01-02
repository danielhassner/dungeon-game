export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e;
}
export function button(label: string, run: () => void, cls = 'btn') { const b = el('button', cls); b.textContent = label; b.onclick = run; return b; }

/** Remembers what is already on screen so the page is only touched when something changes. */
const shown = new WeakMap<Element, Record<string, unknown>>();
function changed(e: Element, k: string, v: unknown) { let m = shown.get(e); if (!m) shown.set(e, m = {}); if (m[k] === v) return false; m[k] = v; return true; }
export const setText = (e: HTMLElement, v: string) => { if (changed(e, 't', v)) e.textContent = v; };
export const setHtml = (e: HTMLElement, v: string) => { if (changed(e, 'h', v)) e.innerHTML = v; };
export const setVar = (e: HTMLElement, k: string, v: string) => { if (changed(e, k, v)) e.style.setProperty(k, v); };
export const setClass = (e: HTMLElement, c: string, on: boolean) => { if (changed(e, `c${c}`, on)) e.classList.toggle(c, on); };
export const setHidden = (e: HTMLElement, h: boolean) => { if (e.hidden !== h) e.hidden = h; };

/** Artwork if it exists, otherwise the emoji. */
export function icon(image: string | undefined, emoji: string) {
    const s = el('span', 'ico');
    if (!image) { s.textContent = emoji; return s; }
    const i = new Image(); i.loading = 'lazy'; i.decoding = 'async'; i.alt = ''; i.draggable = false;
    i.onerror = () => { s.textContent = emoji; }; i.src = image; s.append(i);
    return s;
}

export function draggable(win: HTMLElement) {
    const h = win.querySelector<HTMLElement>('.drag-handle'); if (!h) return;
    h.addEventListener('pointerdown', e => {
        if ((e.target as HTMLElement).closest('button')) return;
        const r = win.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
        Object.assign(win.style, { left: `${r.left}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto', transform: 'none' });
        const move = (m: PointerEvent) => {
            win.style.left = `${Math.min(innerWidth - 80, Math.max(80 - r.width, m.clientX - ox))}px`;
            win.style.top = `${Math.min(innerHeight - 40, Math.max(0, m.clientY - oy))}px`;
        };
        const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
        addEventListener('pointermove', move); addEventListener('pointerup', up);
    });
}

export function confirmBox(text: string, yes: string, run: () => void) {
    $('confirm-text').textContent = text; $('confirm-yes').textContent = yes; $('confirm-box').hidden = false;
    $('confirm-yes').onclick = () => { $('confirm-box').hidden = true; run(); };
    $('confirm-no').onclick = () => { $('confirm-box').hidden = true; };
    $('confirm-no').focus();
}

/** Restarts the page into a fresh state: the simplest way to guarantee nothing leaks between runs. */
export function reboot(action: 'home' | 'load' | 'brief' | 'brief-load' | 'new' | 'editor' | 'floor' | 'gallery') { try { sessionStorage.setItem('boot', action); } catch { /* storage unavailable */ } location.reload(); }
