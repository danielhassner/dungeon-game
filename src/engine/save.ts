import type { AudioSettings } from './Audio';

const SAVE = 'dungeon_game_save', SETTINGS = 'dungeon_game_settings', RECORDS = 'dungeon_game_records';
export const SAVE_VERSION = 1;

const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const loadSave = () => { const s = read(SAVE); return s && s.version === SAVE_VERSION ? s : null; };
export const writeSave = (s: unknown) => write(SAVE, s);
export const clearSave = () => { try { localStorage.removeItem(SAVE); } catch { /* storage unavailable */ } };

export interface Settings extends AudioSettings { shake: boolean; }
export const loadSettings = (): Settings => ({ master: 0.7, music: 0.5, sfx: 0.8, shake: true, ...read(SETTINGS) });
export const saveSettings = (s: Settings) => write(SETTINGS, s);

export interface Records { depth: number; kills: number; victories: number; }
export const loadRecords = (): Records => ({ depth: 0, kills: 0, victories: 0, ...read(RECORDS) });
export const saveRecords = (r: Records) => write(RECORDS, r);
