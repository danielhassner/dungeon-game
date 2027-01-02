import '@fontsource/pirata-one';
import '@fontsource/medievalsharp';
import '../style.css';
import { CLASSES, DIFFICULTIES, FAMILIARS, TWISTS } from './data/classes';
import { POWERS } from './data/powers';
import { SPELL_DB } from './data/spells';
import { MELEE_ABILITY_DB } from './data/skills';
import { audio } from './engine/Audio';
import { Game, type GameOptions } from './engine/Game';
import { clearSave, loadRecords, loadSave, loadSettings } from './engine/save';
import { BRIEF_MEDALS, briefMedal, mmss } from './engine/brief';
import { Pads } from './engine/Pads';
import { buyClass, dailyFor, profile, saveProfile } from './engine/profile';
import { drawFamiliar } from './render/fantasy';
import { weaponClass } from './data/items';
import { drawHero } from './render/sprites';
import { chronicle, openSanctum } from './ui/Chronicle';
import { board } from './ui/Board';
import { $, button, confirmBox, el, esc } from './ui/dom';
import { drawHall } from './ui/hall';
import { PadMenu } from './ui/PadMenu';
import { settings } from './ui/Settings';
import { editor } from './ui/Editor';
import { decode, encode, type Floor } from './engine/floorcode';
import { gallery } from './ui/Gallery';
import { notePlay } from './net/gallery';

const { master, music, sfx } = loadSettings();
audio.settings = { master, music, sfx };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => audio.unlock());
document.addEventListener('visibilitychange', () => { if (document.hidden) document.title = 'The dungeon waits...'; else document.title = "Baldur's Gate: Forbidden Dungeon"; });

let game: Game | null = null, sandbox = false, brief = false, color = '#f39c12', classId = 'wanderer', difficulty = 'normal';

// ── Starting a run ─────────────────────────────────────────────────────────
async function launch(opts: GameOptions) {
    // The canvas uses these fonts, so they have to be ready before the first frame.
    await Promise.race([Promise.all([document.fonts.load("20px 'MedievalSharp'"), document.fonts.load("20px 'Pirata One'")]), new Promise(r => setTimeout(r, 1500))]).catch(() => 0);
    $('home-view').hidden = true; $('color-picker-overlay').hidden = true; $('editor').hidden = true; $('game-view').hidden = false;
    game = new Game($<HTMLCanvasElement>('game-canvas'), opts); game.start();
}
function drawHome() {
    const s = loadSave(), r = loadRecords();
    $('load-btn').hidden = $('quit-btn').hidden = !s;
    if (s) $('save-info').textContent = `${s.hero.name} · level ${s.hero.level} · floor ${s.currentDepth}`;
    $('records').textContent = [r.depth ? `Deepest floor ${r.depth} · Most kills ${r.kills}${r.victories ? ` · Victories ${r.victories}` : ''}` : '', profile.embers ? `🔥 ${profile.embers} embers` : '', profile.folk.length ? `🏮 ${profile.folk.length} in Lanternrest` : ''].filter(Boolean).join(' · ');
    const short = loadSave('brief'), b = profile.brief; $('brief-info').textContent = short ? `in progress · floor ${short.currentDepth} of 6` : b.best ? `best ${BRIEF_MEDALS[briefMedal(b.best)]} ${mmss(b.best)}` : 'a whole adventure in 15 minutes';
    const d = dailyFor(), best = profile.daily[d.date], going = loadSave('daily')?.daily?.date === d.date;
    $('daily-info').textContent = `${CLASSES[d.classId].name} · ${d.twists.map(t => TWISTS[t].name).join(' + ')}${going ? ' · in progress' : best ? ` · best: floor ${best.floor}` : ''}`;
}
const showPicker = (isSandbox: boolean, short = false) => { sandbox = isSandbox; brief = short; const fresh = !profile.taught && profile.stats.runs < 1; $('lesson-row').hidden = isSandbox || short; $<HTMLInputElement>('lesson-box').checked = fresh; $<HTMLDetailsElement>('more-choices').open = !fresh || isSandbox; $('home-view').hidden = true; $('color-picker-overlay').hidden = false; setColor(CLASSES[classId].color); drawWheel(); drawCreator(); };

// ── Hero creation ──────────────────────────────────────────────────────────
function drawCreator() {
    const list = $('class-list'), side = $('class-detail'), c = CLASSES[classId], owned = (id: string) => sandbox || profile.classes.includes(id); list.innerHTML = '';
    for (const k of Object.values(CLASSES)) {
        const b = el('button', `class-card ${k.id === classId ? 'on' : ''} ${owned(k.id) ? '' : 'locked'}`, `<span>${k.icon}</span><div><b>${esc(k.name)}</b><small>${owned(k.id) ? esc(k.tag) : `🔥 ${k.cost} embers`}</small></div>`); b.style.setProperty('--c', k.color);
        b.onclick = () => { classId = k.id; audio.play('ui'); setColor(k.color); drawCreator(); }; list.append(b);
    }
    const start = [...c.spells.map(s => SPELL_DB[s]), ...(c.skill ? [MELEE_ABILITY_DB[c.skill]] : [])];
    side.innerHTML = `<p class="class-story">${esc(c.story)}</p><p><b>❤️ ${c.hp}</b> · ${start.map(s => `${s.icon} ${esc(s.name)}`).join(' · ')}</p><p><b>${esc(c.trait)}.</b> ${esc(POWERS[c.power])}</p><p><b>${c.ultimate.icon} ${esc(c.ultimate.name)}.</b> ${esc(c.ultimate.desc)}</p>`;
    const chips = (box: HTMLElement, items: { id: string; icon: string; name: string; tip: string; on: boolean; off?: boolean }[], pick: (id: string) => void) => { box.innerHTML = ''; items.forEach(i => { const b = button(`${i.icon} ${i.name}`, () => { audio.play('ui'); pick(i.id); drawCreator(); }, `pick ${i.on ? 'on' : ''}`); b.title = i.tip; b.disabled = !!i.off; box.append(b); }); };
    chips($('difficulty-list'), Object.values(DIFFICULTIES).map(d => ({ id: d.id, icon: d.icon, name: d.name, tip: d.desc, on: d.id === difficulty })), id => { difficulty = id; }); $('difficulty-desc').textContent = DIFFICULTIES[difficulty].desc;
    chips($('familiar-list'), [{ id: '', icon: '·', name: 'None', tip: '', on: !profile.familiar }, ...Object.values(FAMILIARS).filter(f => sandbox || profile.familiars.includes(f.id)).map(f => ({ id: f.id, icon: f.icon, name: f.name, tip: f.desc, on: profile.familiar === f.id }))], id => { profile.familiar = id || null; saveProfile(); });
    if ($('familiar-list').children.length === 1) $('familiar-list').append(el('span', 'hint', 'Find friends in the Sanctum'));
    const go = $<HTMLButtonElement>('color-confirm-btn'); go.textContent = owned(classId) ? 'DESCEND' : `UNLOCK FOR 🔥 ${c.cost}`; go.disabled = !owned(classId) && profile.embers < c.cost;
}

$('start-btn').onclick = () => { if (loadSave()) confirmBox('Starting a new adventure replaces the saga you have saved.', 'Start over', () => showPicker(false)); else showPicker(false); };
$('brief-btn').onclick = () => { const s = loadSave('brief'); if (s) void launch({ save: s }); else showPicker(false, true); };
$('sandbox-btn').onclick = () => showPicker(true);
// ── Floors people draw ─────────────────────────────────────────────────────
const playFloor = (custom: Floor, id: string, hung?: string) => { try { sessionStorage.setItem('floor', JSON.stringify([encode(custom), id, hung || null])); } catch { /* storage unavailable */ } if (hung) notePlay(hung); void launch({ custom, hung, classId: id, color: CLASSES[id].color, name: 'The Traveler' }); };
const openEditor = (code?: string) => { $('home-view').hidden = true; editor.open(playFloor, () => { $('home-view').hidden = false; drawHome(); }, code); };
$('editor-btn').onclick = () => openEditor();
const openGallery = (id?: string) => gallery.open((c, k) => playFloor(c.floor, k, c.key), openEditor, drawHome, id);
$('gallery-btn').onclick = () => openGallery();
$('load-btn').onclick = () => { const save = loadSave(); if (save) void launch({ save }); };
$('daily-btn').onclick = () => { const d = dailyFor(), s = loadSave('daily'); if (s?.daily?.date === d.date) void launch({ save: s }); else void launch({ daily: d, color: CLASSES[d.classId].color }); };
$('sanctum-btn').onclick = () => openSanctum(drawHome);
$('chronicle-btn').onclick = () => chronicle.open(null);
$('board-btn').onclick = () => board.open();
$('controls-btn').onclick = () => settings.open(null);
$('quit-btn').onclick = () => confirmBox('Abandon your saved saga? It cannot be brought back.', 'Abandon it', () => { clearSave(); drawHome(); });
$('color-back-btn').onclick = () => { $('color-picker-overlay').hidden = true; $('home-view').hidden = false; };
$('color-confirm-btn').onclick = () => {
    if (!sandbox && !profile.classes.includes(classId)) { if (buyClass(classId)) { audio.play('boon'); drawCreator(); } else audio.play('deny'); return; }
    void launch({ sandbox, brief, lesson: !sandbox && !brief && $<HTMLInputElement>('lesson-box').checked, color, classId, difficulty, familiar: profile.familiar, seed: $<HTMLInputElement>('seed-input').value.trim() || undefined, name: $<HTMLInputElement>('hero-name').value.trim() });
};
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
    const halo = c.createRadialGradient(w / 2, h * 0.52, 10, w / 2, h * 0.52, w * 0.5); halo.addColorStop(0, `${col.startsWith('#') ? `${col}66` : 'rgba(255,255,255,.3)'}`); halo.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = halo; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { const k = (t / 5200 + i / 16) % 1, a = i * 2.4 + t / 2600, r = 60 + i * 9; c.globalAlpha = Math.sin(k * Math.PI) * 0.8; c.fillStyle = i % 3 ? col : '#fff'; c.beginPath(); c.arc(w / 2 + Math.cos(a) * r, h - 40 - k * h * 0.85, 1.6 + (i % 3), 0, 7); c.fill(); } c.globalAlpha = 1;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(w / 2, h - 46, 92, 30, 0, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.ellipse(w / 2, h - 46, 112, 38, 0, 0, 7); c.stroke();
    c.setTransform(5, 0, 0, 5, w / 2, h - 46);
    drawHero(c, { t: t / 1000, walk: t / 190, moving: true, swing: 0, wind: 0, color: col, flash: false, boss: false }, { role: '', classId, armor: CLASSES[classId].gear.chestplate ? '#77706a' : '#7b6248', weapon: weaponClass(CLASSES[classId].gear.weapon || { name: 'dagger' }).kind, weaponColor: '#b4b8c0', helm: false }, 0.5, false, false);
    if (profile.familiar) { c.setTransform(3.4, 0, 0, 3.4, w * 0.17 + Math.sin(t / 900) * 8, h * 0.36 + Math.cos(t / 700) * 8); drawFamiliar(c, profile.familiar, t / 1000, 1); }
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

// ── Controller on the home screen ──────────────────────────────────────────
const pads = new Pads(), padMenu = new PadMenu(); let padTime = 0;
(function padLoop(t: number) {
    if (game) return; requestAnimationFrame(padLoop); const dt = (t - padTime) / 1000; padTime = t; if (!pads.poll() || !pads.first) return;
    padMenu.update(pads.first, dt, () => { if (editor.isOpen) editor.close(); else if (board.isOpen) board.close(); else if (!$('confirm-box').hidden) $('confirm-box').hidden = true; else if (gallery.isOpen) gallery.close(); else if (chronicle.isOpen) chronicle.close(); else if (settings.isOpen) settings.close(); else if (!$('sanctum-panel').hidden) $('close-sanctum').click(); else if (!$('color-picker-overlay').hidden) $('color-back-btn').click(); });
})(0);

for (let i = 0; i < 26; i++) { const m = el('i'); m.style.cssText = `left:${Math.random() * 100}%;top:${30 + Math.random() * 70}%;--s:${2 + Math.random() * 4}px;--d:${8 + Math.random() * 12}s;--c:${['#ffd98a', '#b9a4ff', '#8fe4ff', '#ffb3e2'][i % 4]};animation-delay:-${Math.random() * 20}s`; $('motes').append(m); }

// ── Boot ───────────────────────────────────────────────────────────────────
drawHome();
let boot: string | null = null; try { boot = sessionStorage.getItem('boot'); sessionStorage.removeItem('boot'); } catch { /* storage unavailable */ }
const sent = /^#floor=(.+)$/.exec(location.hash)?.[1]; if (sent) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* not ours to change */ }
if (boot === 'load') $('load-btn').click(); else if (boot === 'brief-load') $('brief-btn').click(); else if (boot === 'brief') showPicker(false, true); else if (boot === 'new') showPicker(false); else if (boot === 'editor') openEditor(); else if (boot === 'floor') { let f: Floor | null = null, id = 'warrior', hung: string | undefined; try { const [c, k, h] = JSON.parse(sessionStorage.getItem('floor') || '[]'); f = decode(c); if (CLASSES[k]) id = k; if (typeof h === 'string') hung = h; } catch { /* nothing to replay */ } if (f) playFloor(f, id, hung); } else if (boot === 'gallery') { let id: string | undefined; try { id = JSON.parse(sessionStorage.getItem('floor') || '[]')[1]; } catch { /* no matter */ } openGallery(id); } else if (sent) openEditor(sent);
// The door has a song of its own. It starts with your first click, because browsers insist.
if (!game) audio.setTheme('title');
