import type { ReactNode } from 'react';
import type { Card } from '../core/cards';
import { ACTIVE_LABEL, describeActive, describeLeader, LEADER_LABEL, SERIES_LABEL } from '../core/skills';
import { CardArt } from './CardTile';

export function Dialog({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="dialog">{children}</div>
    </div>
  );
}

export function CardDialog({ card, onClose, children }: { card: Card; onClose: () => void; children?: ReactNode }) {
  return (
    <Dialog onClose={onClose}>
      <div className="card-head">
        <CardArt card={card} />
        <div>
          <h3>{card.name}</h3>
          <p className="muted">
            No.{card.id}　{SERIES_LABEL[card.series]}
          </p>
          <p>生命 {card.hp}</p>
          <p>攻擊 {card.atk}</p>
          <p>回復 {card.rcv}</p>
        </div>
      </div>
      <div className="skill">
        <h4>隊長技　{LEADER_LABEL[card.leaderSkill.type]}</h4>
        <p>{describeLeader(card.leaderSkill)}</p>
      </div>
      <div className="skill">
        <h4>
          主動技　{ACTIVE_LABEL[card.activeSkill.type]}
          <small>CD {card.activeSkill.cd}</small>
        </h4>
        <p>{describeActive(card.activeSkill)}</p>
      </div>
      {children}
      <button className="btn ghost" onClick={onClose}>
        關閉
      </button>
    </Dialog>
  );
}
