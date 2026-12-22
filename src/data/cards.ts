import type { Card } from '../core/cards';
import json from './cards.json';

export const CARDS = json as Card[];
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
