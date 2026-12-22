import type { Enemy, Fighter } from '../core/battle';

export const DEMO_TEAM: Fighter[] = [
  { id: 'd1', name: '炎星侍', attr: 'fire', hp: 620, atk: 260, rcv: 60 },
  { id: 'd2', name: '潮汐使', attr: 'water', hp: 680, atk: 230, rcv: 85 },
  { id: 'd3', name: '青嵐客', attr: 'wind', hp: 650, atk: 245, rcv: 70 },
  { id: 'd4', name: '曦光衛', attr: 'light', hp: 700, atk: 225, rcv: 80 },
  { id: 'd5', name: '夜幕者', attr: 'dark', hp: 590, atk: 275, rcv: 50 },
  { id: 'd6', name: '赤曜將', attr: 'fire', hp: 640, atk: 265, rcv: 55 },
];

export const DEMO_ENEMIES: Omit<Enemy, 'hp' | 'countdown'>[] = [
  { name: '霧影獸', attr: 'wind', maxHp: 2600, atk: 420, interval: 2 },
  { name: '星蝕巨像', attr: 'dark', maxHp: 6800, atk: 980, interval: 3 },
  { name: '寒潮獸', attr: 'water', maxHp: 2600, atk: 420, interval: 2 },
];
