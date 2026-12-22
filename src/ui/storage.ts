import { parseSave, type SaveData } from '../core/save';

const key = (slot: number) => `astral-samsara:save:${slot}`;

export type SlotState = SaveData | 'broken' | null;

export function readSlot(slot: number): SlotState {
  try {
    const text = localStorage.getItem(key(slot));
    return text === null ? null : parseSave(JSON.parse(text));
  } catch {
    return 'broken';
  }
}

/** 寫入失敗（空間不足、隱私模式）時回傳 false */
export function writeSlot(slot: number, save: SaveData): boolean {
  try {
    localStorage.setItem(key(slot), JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
