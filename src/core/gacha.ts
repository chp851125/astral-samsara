import type { Card, Rarity } from './cards';
import { pick, type Rng } from './rng';

export const DRAW_COST = 5;
export const RATES: Record<Rarity, number> = { 3: 0.7, 4: 0.25, 5: 0.05 };

/** 持有的角色 id，不重複 */
export type Owned = string[];
export interface DrawResult {
  id: string;
  /** new 新角色；dup 重複，退還 1 星魂 */
  kind: 'new' | 'dup';
}

export function rollRarity(rng: Rng): Rarity {
  const x = rng();
  return x < RATES[5] ? 5 : x < RATES[5] + RATES[4] ? 4 : 3;
}

export function drawCards(pool: readonly Card[], owned: Owned, count: number, rng: Rng) {
  const next = new Set(owned);
  const results: DrawResult[] = [];
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(rng);
    const { id } = pick(rng, pool.filter((c) => c.rarity === rarity));
    results.push({ id, kind: next.has(id) ? 'dup' : 'new' });
    next.add(id);
  }
  return { owned: [...next], results, refund: results.filter((r) => r.kind === 'dup').length };
}
