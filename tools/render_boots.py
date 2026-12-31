"""Renders the boot artwork (and the Phoenix Vest) as small 3D scenes, so it sits next to the painted items.

Usage: python3 tools/render_boots.py OUT_DIR [name ...]     needs numpy and pillow
Each boot is a distance field: shaft + foot + sole, then extras such as plates, wings, claws or straps.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from multiprocessing import Pool

N, OUT = 512, 320
f32 = np.float32

def hexc(h):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h
    return np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)], f32) ** 2.2
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def length(*c): return np.sqrt(sum(x * x for x in c))
def ellipsoid(x, y, z, rx, ry, rz): k0 = length(x / rx, y / ry, z / rz); k1 = length(x / rx**2, y / ry**2, z / rz**2) + 1e-6; return k0 * (k0 - 1) / k1
def box(x, y, z, bx, by, bz, r): qx, qy, qz = np.abs(x) - bx, np.abs(y) - by, np.abs(z) - bz; return length(np.maximum(qx, 0), np.maximum(qy, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r
def cone(x, y, z, a, b, r0):
    """A spike from a to b, thick at a."""
    d = np.array(b, f32) - np.array(a, f32); L2 = float((d * d).sum())
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L2, 0, 1)
    return (length(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - r0 * (1 - t) - 0.006) * 0.8

def hash3(i, j, k): h = np.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.547; return h - np.floor(h)
def noise(x, y, z):
    i, j, k = np.floor(x), np.floor(y), np.floor(z); u, v, w = x - i, y - j, z - k
    u, v, w = [t * t * (3 - 2 * t) for t in (u, v, w)]
    g = lambda a, b, c: hash3(i + a, j + b, k + c)
    l = lambda a, b, t: a + (b - a) * t
    return l(l(l(g(0,0,0), g(1,0,0), u), l(g(0,1,0), g(1,1,0), u), v), l(l(g(0,0,1), g(1,0,1), u), l(g(0,1,1), g(1,1,1), u), v), w)
def fbm(x, y, z): return noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15

# x runs from heel (-) to toe (+), y is up, z is sideways. Material ids: 0 body, 1 trim, 2 sole, 3 extra, 4 lining
def boot(x, y, z, o):
    lean = 0.05 * np.clip(y - 0.4, 0, 1); sx = x + 0.17 + lean; top = o.get('tall', 1.0)
    rad = 0.205 + 0.075 * np.clip((y - 0.42) / 0.7, 0, 1) ** 1.5
    shaft = np.maximum(length(sx, z * 1.12) - rad, np.maximum(y - top, 0.2 - y))
    foot = smin(ellipsoid(x + 0.13, y - 0.2, z, 0.25, 0.21, 0.185), ellipsoid(x - 0.2, y - 0.155, z, 0.3, 0.135, 0.185), 0.16)
    foot = np.maximum(foot, 0.055 - y); body = smin(shaft, foot, 0.12)
    st = o['style']
    if st in ('plate', 'golem'):  # overlapping bands
        band = np.abs(((y * 6.2 + np.clip(x, 0, 1) * 5.2) % 1) - 0.5); body = body - 0.026 * (0.5 - band) * 2 + 0.008
    if st == 'golem': body = body - 0.05 * np.round(fbm(x * 6, y * 6, z * 6) * 4) / 4 + 0.025
    if st in ('scale', 'serpent'):
        an = np.arctan2(z, sx) * 3.4; u, v = an + (np.floor(y * 13) % 2) * 0.5, y * 13; du, dv = u - np.floor(u) - 0.5, v - np.floor(v)
        body = body - 0.024 * np.clip(1 - np.abs(du) * 1.5 - dv * 0.6, 0, 1)
    if st in ('fur', 'hide'): body = body - 0.01 * fbm(x * 22, y * 9, z * 22)
    if st in ('bark',): body = body - 0.035 * fbm(x * 26, y * 4, z * 26)
    if st == 'gem': c = 7.5; body = body - 0.03 * np.maximum(np.abs(((x + y) * c) % 1 - 0.5), np.abs(((y - x + z) * c) % 1 - 0.5))
    if st == 'cloth': body = body - 0.014 * np.sin(y * 34 + np.sin(x * 7) * 2) * np.clip(y - 0.25, 0, 0.4) * 2.2
    body = np.maximum(body, -np.maximum(length(sx, z * 1.12) - rad + 0.04, 0.5 - y))  # hollow top
    mat = np.zeros_like(x)
    if st == 'sandal':
        shell = np.abs(body) - 0.014
        gaps = np.minimum(np.abs(((y * 5.4 + x * 1.6) % 1) - 0.5), 1) - o.get('gap', 0.2)
        body = np.maximum(shell, np.minimum(gaps * 0.14, np.minimum(np.abs(z), np.abs(sx)) - 0.034))
    d = body
    def add(nd, m):
        nonlocal d, mat
        mat = np.where(nd < d, m, mat); d = np.minimum(d, nd)
    if o.get('trim', True):
        if st != 'sandal': add(np.maximum(np.abs(length(sx, z * 1.12) - rad - 0.004) - 0.026, np.abs(y - top + 0.035) - 0.04) - 0.006, 1)
        q = length(np.maximum(np.abs(length(sx - 0.02, z * 1.1) - 0.235) - 0.012, 0), np.maximum(np.abs(y - 0.36 + x * 0.12) - 0.026, 0)) - 0.007; add(q, 1)
    # sole follows the foot outline, with a heel block
    out = smin(length((x + 0.13) / 1.25, z / 0.93) - 0.205, length((x - 0.2) / 1.62, z) - 0.195, 0.1)
    add(np.maximum(out, np.abs(y - 0.042) - 0.022) - 0.008, 2)
    add(box(x + 0.21, y - 0.0, z, 0.12, 0.045, 0.13, 0.012), 2)
    if o.get('furcuff'): add((np.maximum(length(sx, z * 1.12) - rad - 0.05, np.abs(y - top + 0.07) - 0.07) - 0.03 - 0.045 * fbm(x * 24, y * 13, z * 24)) * 0.7, 3)
    if o.get('knee'): add(np.maximum(np.abs(length(sx, z * 1.12) - rad - 0.022) - 0.016, ellipsoid(sx - 0.24, y - top + 0.11, z, 0.4, 0.23, 0.17)) * 0.8, 1)
    if o.get('toecap'): add(np.maximum(np.maximum(foot - 0.018, 0.27 - x + (y - 0.1) * 0.5), -body + 0.002) , 1)
    if o.get('claws'):
        for s in (-0.115, 0, 0.115): add(cone(x, y, z, (0.42 - abs(s) * 0.6, 0.13, s), (0.66 - abs(s), 0.035, s * 1.35), 0.048), 3)
    if o.get('spikes'):
        for i in range(4): add(cone(x, y, z, (-0.36 - 0.03 * i, 0.3 + i * 0.19, 0), (-0.58 - 0.02 * i, 0.4 + i * 0.2, 0), 0.04), 3)
    if o.get('wings'):
        for i in range(5):
            a = 0.35 + i * 0.27; L = 0.5 - i * 0.055; cx, cy, cz = -0.3, 0.42 - i * 0.015, 0.23
            ux, uy = -np.cos(a), np.sin(a); px, py = x - cx, y - cy; al = px * ux + py * uy; ac = -px * uy + py * ux
            for s in (1, -1): add(ellipsoid(al - L / 2, ac, z * s - cz - al * 0.12, L / 2 + 0.05, 0.05, 0.02) * 0.6, 3)
    if o.get('laces'):
        for i in range(5): add(length(np.maximum(np.abs(z) - 0.075, 0), (y - 0.36 - i * 0.1 + np.abs(z) * 0.3), (sx - rad * 0.98 + 0.004 - np.clip(0.42 - y, 0, 1) * 0.75)) - 0.013, 1)
    if o.get('gem'): add(ellipsoid(sx - 0.24, y - 0.63, z, 0.035, 0.075, 0.055), 5)
    if o.get('crescent'): add(np.maximum(np.maximum(length(x + 0.1, y - 0.72) - 0.1, -(length(x + 0.06, y - 0.745) - 0.085)), np.abs(z - 0.25) - 0.016), 5)
    return d, mat

def vest(x, y, z, o):
    w = 0.36 + 0.1 * np.clip((y - 0.25) / 0.5, 0, 1); torso = np.maximum(length(x / 1.0, z * 1.55) - w, np.maximum(y - 1.0 + np.abs(np.abs(x) - 0.3) * 0.32, 0.04 - y + np.abs(x) * -0.16))
    torso = torso - 0.02 * np.clip(1 - np.abs(((y * 7 + np.abs(x) * 3.2) % 1) - 0.5) * 2, 0, 1)
    torso = np.maximum(torso, -(length(np.abs(x) - 0.5, (y - 0.76) * 0.8, z * 0.4) - 0.16)); torso = np.maximum(torso, -(length(x, (y - 1.03) * 0.85, z * 0.3) - 0.17)); torso = np.maximum(torso, -(np.maximum(length(x, z * 1.55) - w + 0.045, 0.06 - y)))
    mat = np.zeros_like(x); d = torso
    def add(nd, m):
        nonlocal d, mat
        mat = np.where(nd < d, m, mat); d = np.minimum(d, nd)
    for s in (-1, 1):
        for i in range(5):
            a = 0.25 + i * 0.3; L = 0.36 - i * 0.03; px, py = x * s - 0.03, y - 0.42 - i * 0.045; al = px * np.cos(a) + py * np.sin(a); ac = -px * np.sin(a) + py * np.cos(a)
            add(ellipsoid(al - L / 2, ac, z - 0.285 + al * al * 0.75, L / 2 + 0.03, 0.036, 0.03) * 0.6, 3)
    add(length(np.maximum(np.abs(length(x, z * 1.55) - 0.37) - 0.02, 0), np.maximum(np.abs(y - 0.14) - 0.035, 0)) - 0.012, 1); add(ellipsoid(x, y - 0.6, z - 0.3, 0.075, 0.1, 0.05), 5); add(ellipsoid(x, y - 0.14, z - 0.255, 0.06, 0.055, 0.03), 5)
    return d, mat

B = dict
BOOTS = {
 'Boots of Speed': B(style='hide', c='#8a4b22', t='#e3b04b', x='#fff1cf', wings=1, laces=1, glow='#ffd36a'),
 'Sabatons of the Iron Guard': B(style='plate', c='#8d949e', t='#c99a4a', metal=1, knee=1, tall=0.95),
 'Wind-Step Strider': B(style='cloth', c='#5fb7c4', t='#e9f6f5', x='#ffffff', wings=1, glow='#9ff2ff', tall=0.85),
 'Treading of the Deep': B(style='scale', c='#12616b', t='#caa55a', x='#e8dcc0', gem='#4fffe0', claws=1, wet=1),
 'Sandals of Grace': B(style='sandal', c='#f1e2c0', t='#e8b94e', x='#fff', gem='#ffb3d1', metal=.4, gap=.17),
 'Striders of Speed': B(style='hide', c='#2d5fa8', t='#f0c652', x='#ffe27a', wings=1, toecap=1, glow='#7fc4ff'),
 'Shadow Treads': B(style='cloth', c='#262332', t='#6a5a92', x='#8a6bff', gem='#a57bff', tall=0.95),
 'Dragon Scale Boots': B(style='scale', c='#a8231c', t='#d99a3a', x='#f2e2bd', claws=1, spikes=1, metal=.35),
 'Steps of the Archmage': B(style='cloth', c='#2b3aa6', t='#f0c652', x='#fff', gem='#7fe0ff', crescent=1, stars='#ffe9a0'),
 "Titan's Stomp": B(style='golem', c='#7c7f86', t='#b38a4a', knee=1, cracks='#ffb347', tall=0.9),
 'Void Boots': B(style='plate', c='#2a1c46', t='#8a5cff', x='#b98bff', metal=.8, spikes=1, cracks='#b06bff'),
 'March of the Ancient': B(style='plate', c='#6a7a55', t='#b99a52', metal=.7, cracks='#8dffb0', toecap=1),
 'Mountain Peak Boots': B(style='hide', c='#6b5a4a', t='#8d949e', x='#e9eef2', furcuff=1, laces=1, toecap=1),
 'Wraith-Walk Boots': B(style='cloth', c='#7f95a8', t='#cfe6f2', x='#dff6ff', cracks='#9ff2ff', wings=1, tall=0.9),
 'Phoenix Talons': B(style='scale', c='#d9501a', t='#ffc64a', x='#ffe29a', claws=1, wings=1, metal=.4, cracks='#ffb02a'),
 "Serpent's Glide": B(style='serpent', c='#2f8f3e', t='#d9c25a', x='#f0f7d0', gem='#ffd23a', wet=1),
 'Radiant Sabatons': B(style='plate', c='#e9c15a', t='#fff3cf', x='#fff', metal=1, knee=1, gem='#fff6b0', glow='#ffe08a'),
 'Blood Moon Boots': B(style='hide', c='#5e0f1c', t='#c8ccd6', x='#e8e8f0', crescent='#ff4a4a', gem='#ff3b4e', spikes=1),
 'Gale Force Sandals': B(style='sandal', c='#4f86b8', t='#dfe9f2', x='#f4fbff', wings=1, metal=.3, glow='#a9e4ff'),
 'Ebon Boots': B(style='plate', c='#26262c', t='#4c4c56', x='#8a8a96', metal=1, toecap=1, knee=1),
 'Celestial Steps': B(style='cloth', c='#1d2466', t='#e9ddb0', x='#ffffff', stars='#ffffff', wings=1, gem='#bfe6ff', glow='#8fb6ff'),
 'Abyssal Treads': B(style='plate', c='#14161c', t='#3c4152', x='#d43a3a', metal=.9, spikes=1, claws=1, cracks='#ff3426'),
 "Nomad's Boots": B(style='hide', c='#a9733a', t='#6e4322', x='#e6d2a8', furcuff=1, laces=1, tall=0.8),
 "Gladiator's Sandals": B(style='sandal', c='#8a4f26', t='#c98f3c', metal=.1, knee=1, gap=.2),
 "Elder's Slippers": B(style='cloth', c='#76508c', t='#d9bd6a', x='#eee', tall=0.56, gem='#9bffcf', curl=1),
 'Runesteel Boots': B(style='plate', c='#3f5f86', t='#9fb6cf', metal=1, cracks='#4fd6ff', toecap=1, gem='#6fe6ff'),
 'Darkwood Boots': B(style='bark', c='#5b3a22', t='#6fa045', x='#7fbf4a', furcuff='#5d8a38', cracks='#b6e36a'),
 'Emerald Shoes': B(style='gem', c='#17a05a', t='#e8c25a', tall=0.6, gem='#7dffb8', wet=1, toecap=1),
 'Obsidian Sabatons': B(style='gem', c='#23202c', t='#5c4a78', x='#8f7fb8', wet=1, claws=1, cracks='#ff7a3a'),
 "Hunter's Boots": B(style='hide', c='#5d6a34', t='#7a4c28', x='#c9b58a', laces=1, furcuff=1),
 'Phoenix Vest': B(style='vest', c='#b5301a', t='#ffc64a', x='#ff9a2a', metal=.45, gem='#fff0a0', cracks='#ffb02a', glow='#ff8a2a'),
}

def rot(x, z, a): c, s = np.cos(a), np.sin(a); return x * c - z * s, x * s + z * c

def scene(p, o):
    x, y, z = p
    if o['style'] == 'vest': return vest(*rot(x, z, 0.32)[:1], y, rot(x, z, 0.32)[1], o)
    a = rot(x + 0.06, z - 0.17, 0.5); b = rot(x - 0.12, z + 0.33, 0.34)
    d1, m1 = boot(a[0], y, a[1], o); d2, m2 = boot(b[0], y, b[1], o)
    return np.minimum(d1, d2), np.where(d1 < d2, m1, m2 + 10)

def render(name, out):
    o = BOOTS[name]; u = (np.arange(N, dtype=f32) + 0.5) / N * 2 - 1; X, Y = np.meshgrid(u, -u); is_vest = o['style'] == 'vest'
    span = 0.68 if is_vest else 0.4 + o.get('tall', 1.0) * 0.3 + (0.12 if o.get('wings') else 0.04 if o.get('spikes') else 0); cy = 0.53 if is_vest else o.get('tall', 1.0) * 0.49 + (0.02)
    el = 0.1 if is_vest else 0.3; ce, se = np.cos(el), np.sin(el)
    ro = np.stack([X * span, cy + Y * span * ce + 3 * se, 3 * ce - Y * span * se]).reshape(3, -1).astype(f32); rd = np.array([0, -se, -ce], f32)[:, None]
    ox = 0 if is_vest else -0.1 if o.get('wings') else -0.02; ro[0] += ox
    t = np.full(ro.shape[1], 1.6, f32); live = np.arange(ro.shape[1]); hit = np.zeros(ro.shape[1], bool)
    for _ in range(120):
        if not live.size: break
        d, _m = scene(ro[:, live] + rd * t[live], o); t[live] += d * 0.62
        h = d < 0.0016; hit[live[h]] = True; live = live[~h & (t[live] < 4.8)]
    idx = np.nonzero(hit)[0]; P = ro[:, idx] + rd * t[idx]; e = 0.0022
    n = np.stack([scene(P + np.array(v, f32)[:, None] * e, o)[0] - scene(P - np.array(v, f32)[:, None] * e, o)[0] for v in ((1,0,0),(0,1,0),(0,0,1))]); n /= np.maximum(length(*n), 1e-6)
    ao = np.ones(idx.size, f32)
    for k, s in ((0.03, 1.0), (0.08, 0.8), (0.17, 0.6)): ao -= np.clip(k - scene(P + n * k, o)[0], 0, k) / k * s * 0.32
    ao = np.clip(ao, 0.12, 1); _, m = scene(P, o); m = m % 10
    x, y, z = P; grain = fbm(x * 9, y * 9, z * 9); fine = fbm(x * 34, y * 34, z * 34)
    cols = {0: hexc(o['c']), 1: hexc(o['t']), 2: hexc('#2b1d14' if not o.get('metal') else '#26262b'), 3: hexc(o.get('x', '#d9cbb0') if not isinstance(o.get('furcuff'), str) else o['furcuff']), 5: hexc(o['gem'] if isinstance(o.get('gem'), str) else '#ffffff')}
    if isinstance(o.get('crescent'), str): cols[5] = hexc(o['crescent'])
    al = np.zeros((3, idx.size), f32)
    for k, c in cols.items(): al[:, m == k] = c[:, None]
    al *= (0.62 + grain * 0.55 + (fine - 0.5) * 0.5) * (0.72 + 0.4 * np.clip(y, 0, 1))
    if o['style'] in ('scale', 'serpent'): al = np.where(m == 0, al * (0.8 + 0.7 * noise(np.floor(np.arctan2(z, x) * 5), np.floor(y * 13), y * 0)), al)
    metal = np.where(m == 1, 0.85, np.where(m == 0, o.get('metal', 0), 0)); rough = np.where((m == 5) | (o.get('wet', 0) * (m == 0) > 0), 90, 18 + metal * 38)
    V = -rd; diff = np.zeros((3, idx.size), f32); spec = np.zeros((3, idx.size), f32)
    for L, col, pw in (((-0.55, 0.75, 0.62), (1.0, 0.93, 0.82), 2.3), ((0.9, 0.25, 0.25), (0.45, 0.6, 1.0), 0.85), ((0.1, 0.35, -0.95), (1.0, 0.72, 0.5), 1.5)):
        L = np.array(L, f32); L /= np.linalg.norm(L); nl = np.clip((n * L[:, None]).sum(0), 0, 1); H = L[:, None] + V; H /= np.linalg.norm(H, axis=0); nh = np.clip((n * H).sum(0), 0, 1); c = np.array(col, f32)[:, None]
        diff += c * nl * pw; spec += c * nh ** rough * pw * (0.22 + metal * 0.95) * (nl > 0)
    sky = 0.24 + 0.3 * np.clip(n[1] * 0.5 + 0.5, 0, 1); fres = np.clip(1 - np.abs((n * V).sum(0)), 0, 1) ** 3
    refl = np.clip(0.5 + 0.5 * np.sin((n[1] * 3.2 + n[0] * 1.6) * 2.1), 0, 1) ** 2 * metal
    rgb = al * (diff * (1 - metal * 0.45) + sky + refl * 1.3) * ao + spec * (al * metal * 1.6 + (1 - metal) * 0.5) * ao + fres * 0.18 * ao
    em = np.zeros((3, idx.size), f32)
    if o.get('cracks'):
        w = np.abs(fbm(x * 5.2 + 3, y * 5.2, z * 5.2) - 0.5); k = np.clip(1 - w / 0.022, 0, 1) * (m == 0); em += hexc(o['cracks'])[:, None] * k * 2.4
    if o.get('stars'): s = hash3(np.floor(x * 44), np.floor(y * 44), np.floor(z * 44)); em += hexc(o['stars'])[:, None] * ((s > 0.985) & (m == 0)) * 1.8
    em += cols[5][:, None] * (m == 5) * 0.85
    rgb = rgb + em; full = np.zeros((3, N * N), f32); full[:, idx] = rgb; E = np.zeros((3, N * N), f32); E[:, idx] = em
    A = np.zeros(N * N, f32); A[idx] = 1
    def tone(v): v = np.clip(1 - np.exp(-v * 0.92), 0, 1) ** (1 / 2.2); return np.clip(v + (v - 0.5) * 0.32 * (1 - np.abs(v * 2 - 1)) - 0.035 * (1 - v), 0, 1)
    a8 = Image.fromarray((A.reshape(N, N) * 255).astype(np.uint8)).resize((OUT, OUT), Image.LANCZOS)
    prem = Image.fromarray((tone(full).reshape(3, N, N).transpose(1, 2, 0) * 255).astype(np.uint8)).resize((OUT, OUT), Image.LANCZOS)
    P1, a = np.asarray(prem, f32) / 255, np.asarray(a8, f32)[..., None] / 255
    halo = np.asarray(Image.fromarray((np.clip(E, 0, 1).reshape(3, N, N).transpose(1, 2, 0) * 255).astype(np.uint8)).resize((OUT, OUT)).filter(ImageFilter.GaussianBlur(9)), f32) / 255 * 1.5
    if o.get('glow'): g = np.asarray(a8.filter(ImageFilter.GaussianBlur(15)), f32)[..., None] / 255; halo = halo + g * 0.42 * (hexc(o['glow']) ** (1 / 2.2))
    ha = np.clip(halo.max(2, keepdims=True), 0, 0.75) * (1 - a); oa = a + ha
    col = np.where(oa > 1e-3, (P1 + halo * a * 0.35 + np.clip(halo, 0, 1) * (1 - a)) / np.maximum(oa, 1e-3), 0)
    Image.fromarray((np.clip(np.concatenate([col, oa], 2), 0, 1) * 255).astype(np.uint8), 'RGBA').save(os.path.join(out, name + '.webp'), quality=88)
    return name

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); names = sys.argv[2:] or list(BOOTS)
    with Pool(max(1, min(4, os.cpu_count() or 1) - 1)) as pool:
        for n in pool.starmap(render, [(n, out) for n in names], chunksize=1): print(n)
