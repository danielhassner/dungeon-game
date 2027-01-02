/** A short night: six small floors and three guardians, for when there is somewhere to be in the morning. */
export const BRIEF_TIMES = [12 * 60, 16 * 60, 22 * 60];
export const BRIEF_MEDALS = ['', '🥉', '🥈', '🥇'];
/** 3 is gold. Getting out at all is worth something. */
export const briefMedal = (seconds: number) => seconds <= BRIEF_TIMES[0] ? 3 : seconds <= BRIEF_TIMES[1] ? 2 : seconds <= BRIEF_TIMES[2] ? 1 : 0;
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The candle that burns down in the corner: how long there is before the next medal goes out. */
export function briefLine(seconds: number, floor: number, last: number) { const m = briefMedal(seconds), end = m ? BRIEF_TIMES[3 - m] : 0; return `🕯️ ${mmss(seconds)} · floor ${floor} of ${last}${m ? ` · ${BRIEF_MEDALS[m]} until ${mmss(end)}` : ''}`; }
