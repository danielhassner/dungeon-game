/** Paints the torch-lit hall behind the main menu: a one-point perspective corridor, stone by stone. */
export function drawHall(canvas: HTMLCanvasElement) {
    const w = canvas.width = Math.round(innerWidth * 1.06), h = canvas.height = Math.round(innerHeight * 1.06), c = canvas.getContext('2d')!;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const vx = w / 2, vy = h * 0.46, far = 0.27;
    // x and y run from -1 to 1 across the near opening, z from 0 (you) to 1 (the far wall).
    const at = (x: number, y: number, z: number): [number, number] => { const k = 1.12 * far / (far + z * (1 - far) * 0.95); return [vx + x * k * w / 2, vy + y * k * (y > 0 ? h - vy : vy)]; };
    const torches = [[w * 0.17, h * 0.25], [w * 0.83, h * 0.25]];
    const quad = (pts: [number, number][], base: [number, number, number], dark: number) => {
        const mx = pts.reduce((s, p) => s + p[0], 0) / 4, my = pts.reduce((s, p) => s + p[1], 0) / 4;
        const lit = Math.min(1.12, torches.reduce((s, t) => s + 1.05 * Math.exp(-Math.hypot(mx - t[0], (my - t[1]) * 1.05) / (w * 0.17)), 0.12)) * dark, v = 0.82 + rnd() * 0.36;
        c.fillStyle = `rgb(${base[0] * v * (lit * lit * 1.05 + 0.13)},${base[1] * v * (lit * lit * 0.68 + 0.13)},${base[2] * v * (lit * lit * 0.4 + 0.17)})`;
        c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = Math.max(1, w / 900); c.stroke();
        c.strokeStyle = `rgba(255,190,120,${0.1 * lit})`; c.lineWidth = 1; c.beginPath(); c.moveTo(pts[0][0], pts[0][1] + 1); c.lineTo(pts[1][0], pts[1][1] + 1); c.stroke();
    };
    c.fillStyle = '#050307'; c.fillRect(0, 0, w, h);
    const D = 9, stone: [number, number, number] = [122, 108, 104], slab: [number, number, number] = [104, 92, 90];
    const zs = Array.from({ length: D + 1 }, (_, i) => Math.pow(i / D, 1.5));
    for (let i = 0; i < D; i++) for (let j = 0; j < 8; j++) {
        const a = -1 + j / 4, b = a + 0.25, z0 = zs[i], z1 = zs[i + 1];
        quad([at(a, 1, z1), at(b, 1, z1), at(b, 1, z0), at(a, 1, z0)], slab, 0.95); quad([at(a, -1, z0), at(b, -1, z0), at(b, -1, z1), at(a, -1, z1)], slab, 0.5);
    }
    for (const s of [-1, 1]) for (let r = 0; r < 9; r++) for (let i = 0; i < D; i++) { const y0 = -1 + r * 2 / 9, y1 = y0 + 2 / 9, o = r % 2 ? 0.5 : 0, z0 = zs[i], z1 = zs[i + 1], m = z0 + (z1 - z0) * o; quad([at(s, y0, m), at(s, y0, z1), at(s, y1, z1), at(s, y1, m)], stone, 1); if (o) quad([at(s, y0, z0), at(s, y0, m), at(s, y1, m), at(s, y1, z0)], stone, 1); }
    // Far wall with an archway leading down.
    const [x0, y0] = at(-1, -1, 1), [x1, y1] = at(1, 1, 1), fw = x1 - x0, fh = y1 - y0;
    for (let r = 0; r < 9; r++) for (let j = -1; j < 9; j++) { const bw = fw / 8, a = Math.max(x0, x0 + (j + (r % 2) * 0.5) * bw), b = Math.min(x1, x0 + (j + 1 + (r % 2) * 0.5) * bw), t = y0 + r * fh / 9; if (b > a) quad([[a, t], [b, t], [b, t + fh / 9], [a, t + fh / 9]], stone, 1.15); }
    const ar = fw * 0.17, ay = y0 + fh * 0.5;
    c.fillStyle = '#2e2420'; c.beginPath(); c.arc(vx, ay, ar * 1.22, Math.PI, 0); c.lineTo(vx + ar * 1.22, y1); c.lineTo(vx - ar * 1.22, y1); c.fill();
    const g = c.createLinearGradient(0, ay - ar, 0, y1); g.addColorStop(0, '#020104'); g.addColorStop(1, '#251539'); c.fillStyle = g; c.beginPath(); c.arc(vx, ay, ar, Math.PI, 0); c.lineTo(vx + ar, y1); c.lineTo(vx - ar, y1); c.fill();
    for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(150,110,210,${0.3 - i * 0.055})`; c.fillRect(vx - ar + i * ar * 0.08, y1 - (i + 1) * fh * 0.045, ar * 2 - i * ar * 0.16, 2); }
    // Pools of torchlight on the floor.
    c.globalCompositeOperation = 'lighter';
    for (const [tx, ty] of torches) { const q = c.createRadialGradient(tx, ty, 0, tx, ty, w * 0.24); q.addColorStop(0, 'rgba(255,140,50,0.30)'); q.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); }
    c.globalCompositeOperation = 'source-over';
}
