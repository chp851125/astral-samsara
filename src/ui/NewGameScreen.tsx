import { useState } from 'react';
import { EMPTY_FILTER, filterCards } from '../core/cards';
import type { DrawResult } from '../core/gacha';
import { createRng } from '../core/rng';
import {
  clampDraws,
  createAllSave,
  createDrawSave,
  createPickSave,
  DRAW_RANGE,
  MIN_PICK,
  MODE_LABEL,
  MODES,
  STORY_DRAWS,
  type Mode,
  type SaveData,
} from '../core/save';
import { CARDS } from '../data/cards';
import { CardTile } from './CardTile';
import { DrawReveal } from './DrawReveal';
import { FilterBar } from './FilterBar';
import { Page } from './Page';
import { usePersisted } from './usePersisted';

const ABOUT: Record<Mode, string> = {
  all: '150 名角色全部持有且滿級，抽卡純娛樂。',
  pick: `自由勾選持有角色（至少 ${MIN_PICK} 名）且滿級，抽卡純娛樂。`,
  draw: `自訂抽數 ${DRAW_RANGE[0]}–${DRAW_RANGE[1]}，抽到的就是持有角色。`,
  story: `免費 ${STORY_DRAWS} 抽起步，過關獲得星魂，重複角色可升級。`,
};

export function NewGameScreen({ onBack, onStart }: { onBack: () => void; onStart: (save: SaveData) => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [count, setCount] = useState('50');
  const [made, setMade] = useState<{ save: SaveData; results: DrawResult[] } | null>(null);

  if (made) return <DrawReveal results={made.results} onClose={() => onStart(made.save)} closeLabel="開始冒險" />;
  if (mode === 'pick') return <PickScreen onBack={() => setMode(null)} onDone={(ids) => onStart(createPickSave(ids))} />;

  const draw = (m: 'draw' | 'story', n: number) => setMade(createDrawSave(m, n, createRng(Date.now())));
  if (mode === 'draw') {
    return (
      <Page title={MODE_LABEL.draw} onBack={() => setMode(null)}>
        <p>選擇開局抽數（{DRAW_RANGE.join('–')}）</p>
        <input
          type="range"
          min={DRAW_RANGE[0]}
          max={DRAW_RANGE[1]}
          step={10}
          value={clampDraws(Number(count))}
          aria-label="抽數滑桿"
          onChange={(e) => setCount(e.target.value)}
        />
        <input
          type="number"
          inputMode="numeric"
          className="field"
          min={DRAW_RANGE[0]}
          max={DRAW_RANGE[1]}
          value={count}
          aria-label="抽數"
          onChange={(e) => setCount(e.target.value)}
          onBlur={() => setCount(String(clampDraws(Number(count))))}
        />
        <button className="btn" onClick={() => draw('draw', clampDraws(Number(count)))}>
          抽 {clampDraws(Number(count))} 次並開始
        </button>
      </Page>
    );
  }
  return (
    <Page title="選擇開局模式" onBack={onBack}>
      {MODES.map((m) => (
        <button
          key={m}
          className="btn mode"
          onClick={() => (m === 'all' ? onStart(createAllSave()) : m === 'story' ? draw('story', STORY_DRAWS) : setMode(m))}
        >
          <strong>{MODE_LABEL[m]}</strong>
          <span className="muted">{ABOUT[m]}</span>
        </button>
      ))}
    </Page>
  );
}

function PickScreen({ onBack, onDone }: { onBack: () => void; onDone: (ids: string[]) => void }) {
  const [filter, setFilter] = usePersisted('filter:pick', EMPTY_FILTER);
  const [ids, setIds] = useState<string[]>([]);
  const list = filterCards(CARDS, filter);
  const listed = list.map((c) => c.id);
  return (
    <Page title={MODE_LABEL.pick} onBack={onBack}>
      <FilterBar value={filter} onChange={setFilter} />
      <div className="row">
        <button className="btn ghost" onClick={() => setIds([...new Set([...ids, ...listed])])}>
          全選目前列表
        </button>
        <button className="btn ghost" onClick={() => setIds(ids.filter((id) => !listed.includes(id)))}>
          取消目前列表
        </button>
      </div>
      <div className="card-grid">
        {list.map((c) => (
          <CardTile
            key={c.id}
            card={c}
            picked={ids.includes(c.id)}
            onClick={() => setIds(ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id])}
          />
        ))}
      </div>
      <div className="sticky-foot">
        <button className="btn" disabled={ids.length < MIN_PICK} onClick={() => onDone(ids)}>
          {ids.length < MIN_PICK ? `還需選 ${MIN_PICK - ids.length} 名` : `以 ${ids.length} 名角色開始`}
        </button>
      </div>
    </Page>
  );
}
