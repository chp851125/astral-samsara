import type { Card } from '../core/cards';
import { ORB_LABEL } from '../core/skills';
import { ORB_COLOR } from './orbArt';

export function CardArt({ card }: { card: Card }) {
  const [light, base, dark] = ORB_COLOR[card.attr];
  return (
    <span className="card-art" style={{ borderColor: base, background: `linear-gradient(160deg, ${dark}, #0b1030 75%)` }}>
      <span className="card-attr" style={{ background: base }}>
        {ORB_LABEL[card.attr]}
      </span>
      <span className="card-name" style={{ color: light }}>
        {card.name}
      </span>
      <span className="card-stars">{'★'.repeat(card.rarity)}</span>
    </span>
  );
}

export function CardTile({ card, onClick, dim }: { card: Card; onClick: () => void; dim?: boolean }) {
  return (
    <button className={`card-tile${dim ? ' dim' : ''}`} onClick={onClick}>
      <CardArt card={card} />
    </button>
  );
}
