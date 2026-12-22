declare const __ART__: string[];

const available = new Set(__ART__);

/** 圖片網址；尚未放入該圖時為 undefined */
export function artUrl(dir: 'cards' | 'enemies' | 'bg', id: string): string | undefined {
  const file = `${dir}/${id}.webp`;
  return available.has(file) ? import.meta.env.BASE_URL + file : undefined;
}
