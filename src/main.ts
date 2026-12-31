import '@fontsource/pirata-one';
import '@fontsource/medievalsharp';
import '../style.css';
import { audio } from './engine/Audio';
import { Game, type GameOptions } from './engine/Game';
import { clearSave, loadRecords, loadSave, loadSettings } from './engine/save';
import { drawHero } from './render/sprites';
import { $, confirmBox } from './ui/dom';
import { drawHall } from './ui/hall';
import { settings } from './ui/Settings';

const { master, music, sfx } = loadSettings();
audio.settings = { master, music, sfx };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => audio.unlock());
document.addEventListener('visibilitychange', () => { if (document.hidden) document.title = 'The dungeon waits...'; else document.title = "Baldur's Gate: Forbidden Dungeon"; });

let game: Game | null = null, sandbox = false, color = '#f39c12';

// ── Starting a run ─────────────────────────────────────────────────────────
async function launch(opts: GameOptions) {
    // The canvas uses these fonts, so they have to be ready before the first frame.
    await Promise.race([Promise.all([document.fonts.load("20px 'MedievalSharp'"), document.fonts.load("20px 'Pirata One'")]), new Promise(r => setTimeout(r, 1500))]).catch(() => 0);
    $('home-view').hidden = true; $('color-picker-overlay').hidden = true; $('game-view').hidden = false;
    game = new Game($<HTMLCanvasElement>('game-canvas'), opts); game.start();
}
function drawHome() {
    const s = loadSave(), r = loadRecords();
    $('load-btn').hidden = $('quit-btn').hidden = !s;
    if (s) $('save-info').textContent = `${s.hero.name} · level ${s.hero.level} · floor ${s.currentDepth}`;
    $('records').textContent = r.depth ? `Deepest floor ${r.depth} · Most kills ${r.kills}${r.victories ? ` · Victories ${r.victories}` : ''}` : '';
}
const showPicker = (isSandbox: boolean) => { sandbox = isSandbox; $('home-view').hidden = true; $('color-picker-overlay').hidden = false; setColor('#f39c12'); drawWheel(); };

$('start-btn').onclick = () => { if (loadSave()) confirmBox('Starting a new adventure replaces the saga you have saved.', 'Start over', () => showPicker(false)); else showPicker(false); };
$('sandbox-btn').onclick = () => showPicker(true);
$('load-btn').onclick = () => { const save = loadSave(); if (save) void launch({ save }); };
$('controls-btn').onclick = () => settings.open(null);
$('quit-btn').onclick = () => confirmBox('Abandon your saved saga? It cannot be brought back.', 'Abandon it', () => { clearSave(); drawHome(); });
$('color-back-btn').onclick = () => { $('color-picker-overlay').hidden = true; $('home-view').hidden = false; };
$('color-confirm-btn').onclick = () => void launch({ sandbox, color, name: $<HTMLInputElement>('hero-name').value.trim() });
$('hero-name').onkeydown = e => { if (e.key === 'Enter') $('color-confirm-btn').click(); };

// ── Aura wheel ─────────────────────────────────────────────────────────────
const wheel = $<HTMLCanvasElement>('color-wheel-canvas');
function drawWheel() {
    const c = wheel.getContext('2d', { willReadFrequently: true })!, m = wheel.width / 2, r = m - 4;
    c.clearRect(0, 0, wheel.width, wheel.height); c.save(); c.beginPath(); c.arc(m, m, r, 0, 7); c.clip();
    const hue = c.createConicGradient(0, m, m); for (let i = 0; i <= 12; i++) hue.addColorStop(i / 12, `hsl(${i * 30}, 100%, 50%)`);
    c.fillStyle = hue; c.fillRect(0, 0, wheel.width, wheel.height);
    const white = c.createRadialGradient(m, m, 0, m, m, r * 0.8); white.addColorStop(0, '#fff'); white.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = white; c.fillRect(0, 0, wheel.width, wheel.height); c.restore();
}
function setColor(col: string) { color = col; if (col !== 'rainbow') { $('color-hex-display').textContent = col; $('color-wheel-wrapper').style.setProperty('--aura', col); } }
function pickColor(e: PointerEvent) {
    const r = wheel.getBoundingClientRect(), x = (e.clientX - r.left) * wheel.width / r.width, y = (e.clientY - r.top) * wheel.height / r.height, m = wheel.width / 2;
    if (Math.hypot(x - m, y - m) > m - 6) return;
    const d = wheel.getContext('2d')!.getImageData(Math.round(x), Math.round(y), 1, 1).data;
    setColor(`#${[d[0], d[1], d[2]].map(n => n.toString(16).padStart(2, '0')).join('')}`);
}
wheel.onpointerdown = e => { wheel.setPointerCapture(e.pointerId); pickColor(e); wheel.onpointermove = pickColor; };
wheel.onpointerup = () => { wheel.onpointermove = null; };
// The old secret: underscore turns you into a walking rainbow.
window.addEventListener('keydown', e => { if (e.key === '_' && !$('color-picker-overlay').hidden) { e.preventDefault(); setColor('rainbow'); } });

const preview = $<HTMLCanvasElement>('hero-preview-canvas');
(function animate(t: number) {
    if (game) return;
    requestAnimationFrame(animate);
    if ($('color-picker-overlay').hidden) return;
    const c = preview.getContext('2d')!, w = preview.width, h = preview.height, col = color === 'rainbow' ? `hsl(${(t / 15) % 360}, 95%, 60%)` : color;
    if (color === 'rainbow') { $('color-hex-display').textContent = 'RAINBOW'; $('color-wheel-wrapper').style.setProperty('--aura', col); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(w / 2, h - 46, 92, 30, 0, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.ellipse(w / 2, h - 46, 112, 38, 0, 0, 7); c.stroke();
    c.setTransform(5, 0, 0, 5, w / 2, h - 46);
    drawHero(c, { t: t / 1000, walk: t / 190, moving: true, swing: 0, wind: 0, color: col, flash: false, boss: false }, { role: '', armor: '#7b6248', weapon: 'dagger', weaponColor: '#b4b8c0', helm: false }, 0.5, false, false);
})(0);

// ── Home screen scenery ────────────────────────────────────────────────────
const hall = $<HTMLCanvasElement>('hall-canvas'); drawHall(hall);
window.addEventListener('resize', () => { if (!game) drawHall(hall); });
window.addEventListener('mousemove', e => { if (game) return; const v = $('home-view').style; v.setProperty('--mx', String(e.clientX / innerWidth - 0.5)); v.setProperty('--my', String(e.clientY / innerHeight - 0.5)); });
const spawnBat = () => {
    if (game || $('home-view').hidden || document.hidden) return;
    const b = new Image(); b.src = './bat.svg'; b.alt = ''; b.className = 'bat'; const s = 22 + Math.random() * 34; b.style.width = `${s}px`; $('bat-container').append(b);
    const top = 6 + Math.random() * 45, dir = Math.random() < 0.5, duration = 3500 + Math.random() * 3500, fr = Array.from({ length: 9 }, (_, i) => ({ left: `${dir ? -6 + i * 14 : 106 - i * 14}%`, top: `${top + Math.sin(i * 1.7) * 5}%`, transform: `scaleY(${i % 2 ? 0.55 : 1}) scaleX(${dir ? 1 : -1})` }));
    b.animate(fr, { duration }).onfinish = () => b.remove();
};
setInterval(spawnBat, 2600);

// ── Boot ───────────────────────────────────────────────────────────────────
drawHome();
let boot: string | null = null; try { boot = sessionStorage.getItem('boot'); sessionStorage.removeItem('boot'); } catch { /* storage unavailable */ }
if (boot === 'load') $('load-btn').click(); else if (boot === 'new') showPicker(false);
