import type { Card, Rarity } from './cards';
import { pick, type Rng } from './rng';

export const DRAW_COST = 5;
export const MAX_LEVEL = 10;
export const RATES: Record<Rarity, number> = { 3: 0.7, 4: 0.25, 5: 0.05 };

/** 角色 id → 等級 */
export type Owned = Record<string, number>;
export interface DrawResult {
  id: string;
  /** new 新角色；up 重複升級；max 已滿級，退還 1 星魂 */
  kind: 'new' | 'up' | 'max';
  level: number;
}

export function rollRarity(rng: Rng): Rarity {
  const x = rng();
  return x < RATES[5] ? 5 : x < RATES[5] + RATES[4] ? 4 : 3;
}

export function drawCards(pool: readonly Card[], owned: Owned, count: number, rng: Rng) {
  const next: Owned = { ...owned };
  const results: DrawResult[] = [];
  let refund = 0;
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(rng);
    const { id } = pick(rng, pool.filter((c) => c.rarity === rarity));
    const before = next[id] ?? 0;
    const level = Math.min(MAX_LEVEL, before + 1);
    next[id] = level;
    if (before === MAX_LEVEL) refund++;
    results.push({ id, level, kind: before === 0 ? 'new' : before === MAX_LEVEL ? 'max' : 'up' });
  }
  return { owned: next, results, refund };
}

/** 每級能力 +5% */
export function withLevel(card: Card, level: number): Card {
  const k = 1 + 0.05 * (level - 1);
  return { ...card, hp: Math.round(card.hp * k), atk: Math.round(card.atk * k), rcv: Math.round(card.rcv * k) };
}
