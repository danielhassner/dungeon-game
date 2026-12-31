export class InputHandler {
    keys = new Set<string>();
    mouse = { x: 0, y: 0, left: false, right: false, clicked: false, rClicked: false, moved: false };
    mousePosWorld = { x: 0, y: 0 };
    /** Walking direction from the touch stick, in world space. */
    stick: { x: number; y: number } | null = null;
    constructor(canvas: HTMLCanvasElement) {
        window.addEventListener('keydown', e => { if (!isTyping(e)) this.keys.add(e.code); });
        window.addEventListener('keyup', e => this.keys.delete(e.code));
        // Without this, keys stay "held" forever after alt-tabbing away.
        window.addEventListener('blur', () => this.release());
        window.addEventListener('mousemove', e => { this.mouse.moved = true; const r = canvas.getBoundingClientRect(); this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top; });
        canvas.addEventListener('mousedown', e => {
            if (e.button === 0) { this.mouse.left = true; this.mouse.clicked = true; }
            if (e.button === 2) { this.mouse.right = true; this.mouse.rClicked = true; }
        });
        window.addEventListener('mouseup', e => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
        canvas.addEventListener('contextmenu', e => e.preventDefault());
    }
    press(c: string) { this.keys.add(c); }
    lift(c: string) { this.keys.delete(c); }
    release() { this.keys.clear(); this.stick = null; this.mouse.left = this.mouse.right = false; }
    isDown(c: string) { return this.keys.has(c); }
    consumeClick(right = false) {
        const k = right ? 'rClicked' : 'clicked', c = this.mouse[k];
        this.mouse[k] = false;
        return c;
    }
}
export const isTyping = (e: Event) => e.target instanceof HTMLInputElement && e.target.type === 'text';
