import { useState } from 'react';
import {
  ALLY_SLOT,
  assignSlot,
  EMPTY_FILTER,
  filterCards,
  type Card,
  type Team,
} from '../core/cards';
import { MAX_LEVEL, withLevel, type Owned } from '../core/gacha';
import { autoTeam, type SaveData } from '../core/save';
import { describeLeader } from '../core/skills';
import { CARD_BY_ID, CARDS } from '../data/cards';
import { CardDialog } from './CardDialog';
import { CardTile } from './CardTile';
import { FilterBar } from './FilterBar';
import { Page } from './Page';
import { usePersisted } from './usePersisted';

interface Props {
  save: SaveData;
  onSave: (save: SaveData) => void;
  onBack: () => void;
}

export function TeamScreen({ save, onSave, onBack }: Props) {
  const book = save.teams;
  const setBook = (teams: SaveData['teams']) => onSave({ ...save, teams });
  const [slot, setSlot] = useState<number | null>(null);
  const team = book.teams[book.current];
  const setTeam = (next: Team) =>
    setBook({ ...book, teams: book.teams.map((t, i) => (i === book.current ? next : t)) });

  if (slot !== null) {
    return (
      <CardPicker
        key={slot}
        owned={save.owned}
        ally={slot === ALLY_SLOT}
        team={team}
        onBack={() => setSlot(null)}
        onPick={(id) => {
          setTeam(assignSlot(team, slot, id));
          setSlot(null);
        }}
      />
    );
  }

  const levelOf = (i: number) => (i === ALLY_SLOT ? MAX_LEVEL : save.owned[team[i]!]);
  const cards = team.map((id, i) => (id ? withLevel(CARD_BY_ID.get(id)!, levelOf(i)) : null));
  const sum = (key: 'hp' | 'atk' | 'rcv') => cards.reduce((n, c) => n + (c?.[key] ?? 0), 0);
  return (
    <Page title="隊伍" onBack={onBack}>
      <div className="tabs">
        {book.teams.map((_, i) => (
          <button key={i} className="chip" aria-pressed={i === book.current} onClick={() => setBook({ ...book, current: i })}>
            隊伍 {i + 1}
          </button>
        ))}
      </div>
      <div className="team-slots">
        {cards.map((c, i) => (
          <div key={i}>
            <span className="slot-label">{i === 0 ? '隊長' : i === ALLY_SLOT ? '戰友' : `隊員 ${i}`}</span>
            {c ? (
              <CardTile card={c} level={levelOf(i)} onClick={() => setSlot(i)} />
            ) : (
              <button className="card-tile empty" onClick={() => setSlot(i)} aria-label={`選擇第 ${i + 1} 格角色`}>
                ＋
              </button>
            )}
          </div>
        ))}
      </div>
      <button className="btn ghost" onClick={() => setTeam(autoTeam(save.owned))}>
        自動編隊
      </button>
      <p className="muted">
        生命 {sum('hp')}　攻擊 {sum('atk')}　回復 {sum('rcv')}
      </p>
      {[cards[0], cards[ALLY_SLOT]].map(
        (c, i) =>
          c && (
            <div className="skill" key={i}>
              <h4>隊長技（{i === 0 ? '隊長' : '戰友'}）</h4>
              <p>{describeLeader(c.leaderSkill)}</p>
            </div>
          ),
      )}
      <p className="muted">第 1 格與第 6 格的隊長技同時生效；第 6 格可從全圖鑑任選，視為滿級。</p>
    </Page>
  );
}

interface PickerProps {
  owned: Owned;
  ally: boolean;
  team: Team;
  onBack: () => void;
  onPick: (id: string | null) => void;
}

function CardPicker({ owned, ally, team, onBack, onPick }: PickerProps) {
  const [filter, setFilter] = usePersisted(ally ? 'filter:ally' : 'filter:member', EMPTY_FILTER);
  const [open, setOpen] = useState<Card | null>(null);
  const used = ally ? [] : team.slice(0, ALLY_SLOT);
  const list = filterCards(ally ? CARDS : CARDS.filter((c) => c.id in owned), filter);
  return (
    <Page title={ally ? '選擇戰友' : '選擇隊員'} onBack={onBack}>
      <FilterBar value={filter} onChange={setFilter} />
      <button className="btn ghost" onClick={() => onPick(null)}>
        清空此格
      </button>
      <div className="card-grid">
        {list.map((c) => (
          <CardTile key={c.id} card={c} level={ally ? undefined : owned[c.id]} dim={used.includes(c.id)} onClick={() => setOpen(c)} />
        ))}
      </div>
      {list.length === 0 && <p className="muted">沒有符合條件的角色</p>}
      {open && (
        <CardDialog card={withLevel(open, ally ? MAX_LEVEL : owned[open.id])} onClose={() => setOpen(null)}>
          <button className="btn" onClick={() => onPick(open.id)}>
            {used.includes(open.id) ? '交換到此格' : '選擇'}
          </button>
        </CardDialog>
      )}
    </Page>
  );
}
