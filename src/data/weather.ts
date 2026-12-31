import type { RuleMods } from '../engine/rules';

/** Four seasons, three floors each. They change what the ground looks like and lean the rules a little. */
export interface Season { id: string; name: string; icon: string; desc: string; color: string; mods: RuleMods; sky: [string, number][]; }
export const SEASONS: Season[] = [
    { id: 'spring', name: 'Spring', icon: '🌸', desc: 'Healing is 20% stronger.', color: '#ffb3d9', mods: { heal: 1.2 }, sky: [['petals', 3], ['rain', 3], ['clear', 2], ['fog', 1], ['storm', 1]] },
    { id: 'summer', name: 'Summer', icon: '☀️', desc: 'You learn 12% faster in the long light.', color: '#ffd76a', mods: { xp: 1.12 }, sky: [['heat', 3], ['storm', 2], ['clear', 2], ['embers', 2], ['wind', 1]] },
    { id: 'autumn', name: 'Autumn', icon: '🍁', desc: 'Harvest: 20% more gold, and more monster parts.', color: '#ff9a4a', mods: { gold: 1.2, parts: 1.3 }, sky: [['leaves', 3], ['wind', 3], ['fog', 2], ['rain', 2], ['clear', 1]] },
    { id: 'winter', name: 'Winter', icon: '❄️', desc: 'Monsters are 8% slower and 8% tougher.', color: '#bfe8ff', mods: { foeSpeed: 0.92, hp: 1.08 }, sky: [['snow', 4], ['aurora', 3], ['fog', 1], ['clear', 1]] },
];
export const seasonOf = (depth: number): Season => SEASONS[Math.floor((Math.max(1, depth) - 1) / 3) % 4];

/** What falls out of the sky on one floor. Good and bad news for both sides. */
export interface Weather { id: string; name: string; icon: string; desc: string; color: string; mods: RuleMods; /** 0 kind, 1 mixed, 2 dangerous. */ risk: number; }
const W = (id: string, name: string, icon: string, color: string, risk: number, desc: string, mods: RuleMods = {}): Weather => ({ id, name, icon, color, risk, desc, mods });
export const WEATHERS: Record<string, Weather> = {
    clear: W('clear', 'Clear skies', '✨', '#dfe6ff', 0, 'Nothing falls but light.'),
    petals: W('petals', 'Petalfall', '🌸', '#ffb3d9', 0, 'Everyone in your party slowly mends.'),
    rain: W('rain', 'Warm rain', '🌧️', '#7fb8ff', 1, 'Everything is wet. Lightning hits 40% harder, fire burns half as long.'),
    storm: W('storm', 'Thunderstorm', '⛈️', '#b9a8ff', 2, 'Rain, and lightning that does not care who it hits. Watch the ground.'),
    heat: W('heat', 'Heatwave', '🥵', '#ffb04a', 1, 'Fire burns 50% hotter. Ice melts twice as fast.'),
    embers: W('embers', 'Emberfall', '🔥', '#ff7a3a', 2, 'Burning coals drift down and set fire to whoever stands under them.'),
    leaves: W('leaves', 'Falling leaves', '🍂', '#ffa552', 0, 'Dodging kicks up leaves that hide you. Dodges recharge 25% faster.'),
    wind: W('wind', 'High wind', '🌬️', '#c8f4e8', 1, 'You move 12% faster and arrows fly faster, but gusts push everyone around.'),
    fog: W('fog', 'Low cloud', '🌫️', '#c4cbd8', 1, 'You see less far, and so do they. Hits on monsters that have not noticed you do double damage.'),
    snow: W('snow', 'Snowfall', '🌨️', '#e6f6ff', 1, 'Cold holds monsters 60% longer, but your own steps are 5% slower.'),
    aurora: W('aurora', 'Aurora', '🌌', '#9dffd8', 0, 'Spells hit 20% harder and your ultimate charges 50% faster.', { ult: 1.5 }),
};
