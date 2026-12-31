#!/usr/bin/env node
// A small leaderboard for the daily dungeon. No dependencies: `node server/leaderboard.mjs`.
// PORT (8787), DATA (./leaderboard.json), ORIGIN (allowed website, default any), TRUST_PROXY=1 behind a proxy.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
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

export function createBoard({ file = null, origin = '*', now = Date.now, trustProxy = false, perMinute = 20 } = {}) {
    /** date → player key (hashed) → entry */
    let days = {}; if (file) try { days = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first run */ }
    let timer = null; const save = () => { if (!file || timer) return; timer = setTimeout(() => { timer = null; writeFileSync(`${file}.tmp`, JSON.stringify(days)); renameSync(`${file}.tmp`, file); }, 400); timer.unref?.(); };
    const hits = new Map(), busy = ip => { const t = now(), h = (hits.get(ip) || []).filter(x => t - x < 60000); h.push(t); hits.set(ip, h); if (hits.size > 5000) hits.clear(); return h.length > perMinute; };
    return createServer((req, res) => {
        const url = new URL(req.url, 'http://x'), send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' }); res.end(body === null ? '' : JSON.stringify(body)); };
        if (req.method === 'OPTIONS') return send(204, null);
        if (url.pathname !== '/scores') return send(404, { error: 'not found' });
        if (req.method === 'GET') { const list = Object.values(Object.hasOwn(days, url.searchParams.get('date')) ? days[url.searchParams.get('date')] : {}); return send(200, { entries: list.sort((a, b) => b.score - a.score || a.time - b.time).slice(0, 50) }); }
        if (req.method !== 'POST') return send(405, { error: 'method' });
        const ip = (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress; if (busy(ip)) return send(429, { error: 'slow down' });
        let raw = '', over = false; req.on('data', c => { raw += c; if (raw.length > 2000 && !over) { over = true; send(413, { error: 'too large' }); req.destroy(); } });
        req.on('end', () => {
            if (over) return; let o; try { o = JSON.parse(raw); } catch { return send(400, { error: 'json' }); }
            const e = readEntry(o); if (!e || typeof o.key !== 'string' || o.key.length < 16 || o.key.length > 80) return send(400, { error: 'not a valid score' }); if (!isCurrent(e.date, now())) return send(400, { error: 'not today' });
            const who = createHash('sha256').update(o.key).digest('hex').slice(0, 24), day = days[e.date] ||= {}; if (!day[who] && Object.keys(day).length >= 5000) return send(507, { error: 'full' });
            if (!day[who] || day[who].score < e.score) day[who] = e; else day[who].name = e.name;
            const keep = Object.keys(days).sort().slice(-60); for (const d in days) if (!keep.includes(d)) delete days[d]; save();
            send(200, { ok: true, best: day[who].score });
        });
    });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = Number(process.env.PORT) || 8787; createBoard({ file: process.env.DATA || 'leaderboard.json', origin: process.env.ORIGIN || '*', trustProxy: process.env.TRUST_PROXY === '1' }).listen(port, () => console.log(`Leaderboard on http://localhost:${port}/scores`));
}
