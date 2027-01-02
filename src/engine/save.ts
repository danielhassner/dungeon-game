import type { AudioSettings } from './Audio';

const SAVE = 'dungeon_game_save', SETTINGS = 'dungeon_game_settings', RECORDS = 'dungeon_game_records';
export const SAVE_VERSION = 1;

const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/** The daily dungeon and the short night have their own slots, so they never replace your adventure. */
export type Slot = 'saga' | 'daily' | 'brief';
const slotKey = (s: Slot) => s === 'saga' ? SAVE : `${SAVE}_${s}`;
export const loadSave = (slot: Slot = 'saga') => { const s = read(slotKey(slot)); return s && s.version === SAVE_VERSION ? s : null; };
export const writeSave = (s: unknown, slot: Slot = 'saga') => write(slotKey(slot), s);
export const clearSave = (slot: Slot = 'saga') => { try { localStorage.removeItem(slotKey(slot)); } catch { /* storage unavailable */ } };

export interface Settings extends AudioSettings { shake: boolean; /** Bloom, mist and drifting lights. */ fancy: boolean; /** Advice, the first time something comes up. */ tips: boolean; }
export const loadSettings = (): Settings => ({ master: 0.7, music: 0.5, sfx: 0.8, shake: true, fancy: true, tips: true, ...read(SETTINGS) });
export const saveSettings = (s: Settings) => write(SETTINGS, s);

export interface Records { depth: number; kills: number; victories: number; }
export const loadRecords = (): Records => ({ depth: 0, kills: 0, victories: 0, ...read(RECORDS) });
export const saveRecords = (r: Records) => write(RECORDS, r);
