import { useState } from 'react';
import { EMPTY_FILTER, filterCards, type Card } from '../core/cards';
import type { Owned } from '../core/gacha';
import { CARDS } from '../data/cards';
import { CardDialog } from './CardDialog';
import { CardTile } from './CardTile';
import { FilterBar } from './FilterBar';
import { Page } from './Page';
import { usePersisted } from './usePersisted';

export function CodexScreen({ onBack, owned }: { onBack: () => void; owned?: Owned }) {
  const [filter, setFilter] = usePersisted('filter:codex', EMPTY_FILTER);
  const [open, setOpen] = useState<Card | null>(null);
  const list = filterCards(CARDS, filter);
  return (
    <Page title="圖鑑" onBack={onBack}>
      <FilterBar value={filter} onChange={setFilter} />
      <p className="muted">
        {list.length} / {CARDS.length}
        {owned && `　持有 ${Object.keys(owned).length}`}
      </p>
      <div className="card-grid">
        {list.map((c) => (
          <CardTile key={c.id} card={c} level={owned?.[c.id]} dim={owned && !(c.id in owned)} onClick={() => setOpen(c)} />
        ))}
      </div>
      {open && <CardDialog card={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}
