#!/usr/bin/env node
// A small leaderboard for the daily dungeon, the gallery of floors people draw, and the letters they leave each other. No dependencies: `node server/leaderboard.mjs`.
// PORT (8787), DATA (./leaderboard.json), ORIGIN (allowed website, default any), TRUST_PROXY=1 behind a proxy.
// ADMIN is a long secret of your own. With it you can take a floor down:
//   curl -X POST your-server/remove -H 'content-type: application/json' -d '{"admin":"SECRET","who":"...","id":"..."}'
// and read what people said about their runs: POST {"admin":"SECRET"} to /feedback
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The same rules as src/net/score.ts. tests/journey.test.ts checks that the two agree.
export const scoreOf = e => e.floor * 1000 + e.bosses * 400 + Math.min(e.kills, 999) * 5 + Math.max(0, Math.round(500 - e.time / 12));
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'A traveler';
const whole = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : null;
export function readEntry(o) {
    if (!o || typeof o !== 'object') return null; const floor = whole(o.floor, 500), kills = whole(o.kills, 20000), bosses = whole(o.bosses, 400), time = whole(o.time, 604800);
    if (floor === null || floor < 1 || kills === null || bosses === null || time === null || !/^\d{4}-\d{2}-\d{2}$/.test(String(o.date))) return null;
    if (bosses > floor + 6 || time < (floor - 1) * 4) return null;
    const e = { name: cleanName(o.name), classId: String(o.classId || 'wanderer').replace(/[^a-z]/g, '').slice(0, 16) || 'wanderer', date: String(o.date), floor, kills, bosses, time };
    return { ...e, score: scoreOf(e) };
}
/** Only today, give or take a time zone. */
export const isCurrent = (date, now = Date.now()) => Math.abs(Date.parse(`${date}T12:00:00Z`) - now) < 38 * 3600e3;

// ── The gallery. The same checks as src/net/gallery.ts, and the game reads every code again before it believes it. ──
const MOST = 3, KEPT = 200, count = (v, max) => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0;
/** Looks like a floor, and its checksum is right. */
export function looksLikeFloor(code) {
    if (typeof code !== 'string' || code.length > 24000 || !/^LR1[\w-]{16,}$/.test(code)) return false;
    const b = Buffer.from(code.slice(3), 'base64url'), n = b.length - 2; let h = 0x811c9dc5; for (let i = 0; i < n; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193); } return n > 12 && ((h ^ h >>> 16) & 0xffff) === (b[n] << 8 | b[n + 1]);
}
const slates = (o, now) => { const out = []; for (const f of Array.isArray(o) ? o.slice(0, MOST) : []) if (f && /^[a-z0-9]{4,14}$/.test(String(f.id)) && looksLikeFloor(f.code) && !out.some(x => x.id === f.id || x.code === f.code)) out.push({ id: String(f.id), code: f.code, at: Math.min(now, count(f.at, 1e14)) }); return out; };
const marks = (o, now) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, m]) => /^[\w-]{1,40}~[a-z0-9]{2,14}$/.test(k) && m && typeof m === 'object').map(([k, m]) => { const b = count(m.b, 86400), d = !!m.d && b >= 2; return [k, { s: d ? count(m.s, 5) : 0, p: count(m.p, 999), d, b: d ? b : 0, at: Math.min(now, count(m.at, 1e14)) }]; }).sort((a, b) => b[1].at - a[1].at).slice(0, KEPT));

// ── Letters, and how it felt. A letter is numbers that stand for phrases (src/data/letters.ts), so there is nothing to moderate. ──
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const posted = (o, now) => { const out = []; for (const l of Array.isArray(o) ? o.slice(0, 12) : []) { if (!l || !/^[a-z0-9]{4,14}$/.test(String(l.id)) || !int(l.f, 99) || l.f < 1 || !int(l.x, 200) || !int(l.y, 200) || !int(l.k, 20) || !Array.isArray(l.m) || ![2, 5].includes(l.m.length) || !l.m.every(n => int(n, 400)) || out.some(x => x.id === l.id)) continue; out.push({ id: String(l.id), f: l.f, s: String(l.s ?? '').replace(/[^\w:-]/g, '').slice(0, 24), x: l.x, y: l.y, k: l.k, c: String(l.c ?? '').replace(/[^a-z]/g, '').slice(0, 16), m: l.m.slice(), at: Math.min(now, count(l.at, 1e14)) }); } return out; };
const hearts = o => [...new Set((Array.isArray(o) ? o : []).filter(k => typeof k === 'string' && /^[\w-]{1,40}~[a-z0-9]{4,14}$/.test(k)))].slice(-200), word = v => String(v ?? '').replace(/[^a-z]/gi, '').slice(0, 20).toLowerCase();
const verdicts = o => (Array.isArray(o) ? o.slice(-30) : []).filter(r => r && int(r.floor, 500) && int(r.mins, 10000) && ['easy', 'right', 'hard', 'dull'].includes(r.feel)).map(r => ({ floor: r.floor, mins: r.mins, feel: r.feel, cls: word(r.cls), diff: word(r.diff), part: word(r.part), won: !!r.won }));

export function createBoard({ admin = '', file = null, origin = '*', now = Date.now, trustProxy = false, perMinute = 20 } = {}) {
    /** date → player key (hashed) → entry */
    let days = {}; if (file) try { days = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first run */ }
    let timer = null; const save = () => { if (!file || timer) return; timer = setTimeout(() => { timer = null; writeFileSync(`${file}.tmp`, JSON.stringify(days)); renameSync(`${file}.tmp`, file); }, 400); timer.unref?.(); };
    const gfile = file && `${file.replace(/\.json$/, '')}.gallery.json`; let gallery = { floors: {}, voters: {}, letters: {}, hearts: {}, feedback: {} }; if (gfile) try { gallery = { ...gallery, ...JSON.parse(readFileSync(gfile, 'utf8')) }; } catch { /* first run */ }
    let gtimer = null; const gsave = () => { if (!gfile || gtimer) return; gtimer = setTimeout(() => { gtimer = null; writeFileSync(`${gfile}.tmp`, JSON.stringify(gallery)); renameSync(`${gfile}.tmp`, gfile); }, 400); gtimer.unref?.(); };
    const own = (o, k) => Object.hasOwn(o, k) ? o[k] : null, byNew = o => Object.entries(o).sort((a, b) => b[1].at - a[1].at), same = (a, b) => { const x = createHash('sha256').update(String(a)).digest(), y = createHash('sha256').update(String(b)).digest(); return timingSafeEqual(x, y); };
    /** What to answer, as [status, body]. */
    const shelf = (path, o) => {
        const t = now(); if (path === '/remove') { if (!admin || admin.length < 12 || !same(o.admin, admin)) return [403, { error: 'no' }]; const f = own(gallery.floors, String(o.who)); if (!f) return [404, { error: 'not found' }]; f.list = f.list.filter(x => x.id !== o.id); if (!f.list.length) delete gallery.floors[o.who]; gsave(); return [200, { ok: true }]; }
        if (path === '/feedback' && o.admin !== undefined) return admin.length >= 12 && same(o.admin, admin) ? [200, { runs: Object.values(gallery.feedback).flatMap(f => f.runs) }] : [403, { error: 'no' }];
        if (typeof o.key !== 'string' || o.key.length < 16 || o.key.length > 80) return [400, { error: 'key' }]; const who = createHash('sha256').update(o.key).digest('hex').slice(0, 24);
        const keep = (coll, doc, most) => { if (!own(gallery[coll], who) && Object.keys(gallery[coll]).length >= most) delete gallery[coll][byNew(gallery[coll]).pop()[0]]; gallery[coll][who] = { at: t, ...doc }; gsave(); return [200, { ok: true }]; };
        if (path === '/letters') { if (o.hearts !== undefined) return keep('hearts', { keys: hearts(o.hearts) }, 20000); if (o.list !== undefined) return keep('letters', { name: cleanName(o.name), list: posted(o.list, t) }, 20000); return [200, { me: who, letters: byNew(gallery.letters).slice(0, 300).map(([k, l]) => ({ who: k, name: l.name, list: l.list })), hearts: byNew(gallery.hearts).slice(0, 400).map(([k, h]) => ({ who: k, keys: h.keys })) }]; }
        if (path === '/feedback') return keep('feedback', { runs: verdicts(o.runs) }, 20000);
        if (path === '/gallery') return [200, { me: who, floors: byNew(gallery.floors).slice(0, 200).map(([k, f]) => ({ who: k, floors: f.list })), voters: byNew(gallery.voters).slice(0, 400).map(([k, v]) => ({ who: k, name: v.name, marks: v.marks })) }];
        if (path === '/floors') { const had = own(gallery.floors, who); if (o.floors === undefined) return [200, { floors: had?.list || [] }]; if (!Array.isArray(o.floors) || o.floors.length > MOST) return [400, { error: 'three floors each' }]; const list = slates(o.floors, t); if (list.length !== o.floors.length) return [400, { error: 'not a floor' }]; if (!had && Object.keys(gallery.floors).length >= 2000) return [507, { error: 'full' }]; if (list.length) gallery.floors[who] = { at: Math.max(...list.map(s => s.at)), list }; else delete gallery.floors[who]; gsave(); return [200, { ok: true }]; }
        if (!own(gallery.voters, who) && Object.keys(gallery.voters).length >= 20000) delete gallery.voters[byNew(gallery.voters).pop()[0]]; gallery.voters[who] = { at: t, name: cleanName(o.name), marks: marks(o.marks, t) }; gsave(); return [200, { ok: true }];
    };
    const hits = new Map(), busy = ip => { const t = now(), h = (hits.get(ip) || []).filter(x => t - x < 60000); h.push(t); hits.set(ip, h); if (hits.size > 5000) hits.clear(); return h.length > perMinute; };
    return createServer((req, res) => {
        const url = new URL(req.url, 'http://x'), send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' }); res.end(body === null ? '' : JSON.stringify(body)); };
        if (req.method === 'OPTIONS') return send(204, null);
        const shared = ['/gallery', '/floors', '/ratings', '/remove', '/letters', '/feedback'].includes(url.pathname), most = url.pathname === '/floors' ? 76000 : url.pathname === '/ratings' ? 40000 : url.pathname === '/letters' ? 16000 : url.pathname === '/feedback' ? 8000 : 2000; if (url.pathname !== '/scores' && !shared) return send(404, { error: 'not found' });
        if (req.method === 'GET' && !shared) { const list = Object.values(Object.hasOwn(days, url.searchParams.get('date')) ? days[url.searchParams.get('date')] : {}); return send(200, { entries: list.sort((a, b) => b.score - a.score || a.time - b.time).slice(0, 50) }); }
        if (req.method !== 'POST') return send(405, { error: 'method' });
        const ip = (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress; if (busy(ip)) return send(429, { error: 'slow down' });
        let raw = '', over = false; req.on('data', c => { raw += c; if (raw.length > most && !over) { over = true; send(413, { error: 'too large' }); req.destroy(); } });
        req.on('end', () => {
            if (over) return; let o; try { o = JSON.parse(raw); } catch { return send(400, { error: 'json' }); } if (shared) return o && typeof o === 'object' ? send(...shelf(url.pathname, o)) : send(400, { error: 'json' });
            const e = readEntry(o); if (!e || typeof o.key !== 'string' || o.key.length < 16 || o.key.length > 80) return send(400, { error: 'not a valid score' }); if (!isCurrent(e.date, now())) return send(400, { error: 'not today' });
            const who = createHash('sha256').update(o.key).digest('hex').slice(0, 24), day = days[e.date] ||= {}; if (!day[who] && Object.keys(day).length >= 5000) return send(507, { error: 'full' });
            if (!day[who] || day[who].score < e.score) day[who] = e; else day[who].name = e.name;
            const keep = Object.keys(days).sort().slice(-60); for (const d in days) if (!keep.includes(d)) delete days[d]; save();
            send(200, { ok: true, best: day[who].score });
        });
    });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = Number(process.env.PORT) || 8787; createBoard({ file: process.env.DATA || 'leaderboard.json', origin: process.env.ORIGIN || '*', trustProxy: process.env.TRUST_PROXY === '1', admin: process.env.ADMIN || '' }).listen(port, () => console.log(`Leaderboard and gallery on http://localhost:${port}`));
}
