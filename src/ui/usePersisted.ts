import { useEffect, useState } from 'react';

const PREFIX = 'astral-samsara:';

export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const text = localStorage.getItem(PREFIX + key);
      return text ? (JSON.parse(text) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // 儲存空間不可用時僅保留在記憶體
    }
  }, [key, value]);
  return [value, setValue] as const;
}
