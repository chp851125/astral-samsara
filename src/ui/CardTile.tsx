import type { Card } from '../core/cards';
import { ORB_LABEL } from '../core/skills';
import { artUrl } from './art';
import { ORB_COLOR } from './orbArt';

export function CardArt({ card }: { card: Card }) {
  const [light, base, dark] = ORB_COLOR[card.attr];
  const src = artUrl('cards', card.id);
  return (
    <span className="card-art" style={{ borderColor: base, background: `linear-gradient(160deg, ${dark}, #0b1030 75%)` }}>
      <span className="card-attr" style={{ background: base }}>
        {ORB_LABEL[card.attr]}
      </span>
      {src ? (
        <img src={src} alt={card.name} loading="lazy" draggable={false} />
      ) : (
        <span className="card-name" style={{ color: light }}>
          {card.name}
        </span>
      )}
      <span className="card-stars">{'★'.repeat(card.rarity)}</span>
    </span>
  );
}

interface TileProps {
  card: Card;
  onClick: () => void;
  dim?: boolean;
  level?: number;
  /** 有給值時為可勾選的卡片 */
  picked?: boolean;
}

export function CardTile({ card, onClick, dim, level, picked }: TileProps) {
  return (
    <button className={`card-tile${dim ? ' dim' : ''}${picked ? ' picked' : ''}`} aria-pressed={picked} onClick={onClick}>
      <CardArt card={card} />
      {level !== undefined && <span className="tag">Lv.{level}</span>}
    </button>
  );
}
