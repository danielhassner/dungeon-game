const cache = new Map<string, [number, number, number]>();
export function rgb(hex: string): [number, number, number] {
    let c = cache.get(hex);
    if (!c) {
        const h = hex.length === 4 ? hex.slice(1).split('').map(x => x + x).join('') : hex.slice(1);
        c = [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
        cache.set(hex, c);
    }
    return c;
}
/** Lightens (f > 1) or darkens (f < 1) a colour. hsl() strings pass through a filter-free approximation. */
export function shade(color: string, f: number) {
    if (color[0] !== '#') return color.replace(/(\d+)%\)/, (_, l) => `${Math.min(92, Math.round(+l * f))}%)`);
    const [r, g, b] = rgb(color), k = (v: number) => Math.round(f <= 1 ? v * f : Math.min(255, v + (255 - v) * Math.min(1, (f - 1) * 0.6) + v * (f - 1) * 0.25));
    return `rgb(${k(r)},${k(g)},${k(b)})`;
}
export function alpha(color: string, a: number) {
    if (color[0] !== '#') return color.replace('hsl(', 'hsla(').replace(')', `, ${a})`);
    const [r, g, b] = rgb(color); return `rgba(${r},${g},${b},${a})`;
}

const glows = new Map<string, HTMLCanvasElement>();
/** Soft round light in any colour, drawn once and reused. Far cheaper than shadowBlur. */
export function glow(color: string) {
    const key = color[0] === '#' ? color : color.replace(/hsl\(([\d.]+)/, (_, h) => `hsl(${Math.round(+h / 15) * 15}`);
    let c = glows.get(key);
    if (!c) {
        c = document.createElement('canvas'); c.width = c.height = 128;
        const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, alpha(key, 1)); g.addColorStop(0.25, alpha(key, 0.55)); g.addColorStop(0.6, alpha(key, 0.14)); g.addColorStop(1, alpha(key, 0));
        x.fillStyle = g; x.fillRect(0, 0, 128, 128); glows.set(key, c);
    }
    return c;
}
export function drawGlow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1) {
    c.globalAlpha = a; c.drawImage(glow(color), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
}
