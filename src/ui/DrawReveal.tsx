import { useEffect, useState } from 'react';
import type { DrawResult } from '../core/gacha';
import { CARD_BY_ID } from '../data/cards';
import { CardArt } from './CardTile';
import { Backdrop } from './Page';

const TAG: Record<DrawResult['kind'], string> = { new: 'NEW', up: '升級', max: '星魂 +1' };

interface Props {
  results: DrawResult[];
  onClose: () => void;
  closeLabel?: string;
  /** 純娛樂抽卡不顯示取得標籤 */
  plain?: boolean;
}

/** 逐張翻開；抽數多時加快，最長約 6 秒 */
export function DrawReveal({ results, onClose, closeLabel = '確定', plain }: Props) {
  const [shown, setShown] = useState(0);
  const done = shown >= results.length;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setShown((n) => n + Math.ceil(results.length / 60)), Math.max(100, 400 - results.length * 10));
    return () => clearTimeout(timer);
  }, [shown, done, results.length]);

  const count = (r: number) => results.filter((x) => CARD_BY_ID.get(x.id)!.rarity === r).length;
  return (
    <main className="page">
      <Backdrop scene="home" />
      <h2 className="reveal-title">{done ? '召喚結果' : '召喚中…'}</h2>
      {done && (
        <p className="muted">
          5★ {count(5)}　4★ {count(4)}　3★ {count(3)}
        </p>
      )}
      <div className="card-grid">
        {results.map((r, i) => {
          const card = CARD_BY_ID.get(r.id)!;
          return i < shown ? (
            <div key={i} className={`reveal r${card.rarity}`}>
              <CardArt card={card} />
              {!plain && <span className={`tag ${r.kind}`}>{r.kind === 'up' ? `Lv.${r.level}` : TAG[r.kind]}</span>}
            </div>
          ) : (
            <div key={i} className="card-back" />
          );
        })}
      </div>
      <div className="sticky-foot">
        <button className="btn" onClick={() => (done ? onClose() : setShown(results.length))}>
          {done ? closeLabel : '跳過動畫'}
        </button>
      </div>
    </main>
  );
}
