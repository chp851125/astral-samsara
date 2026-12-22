import { ATTRS } from '../core/board';
import { EMPTY_FILTER, type CardFilter, type Rarity } from '../core/cards';
import {
  ACTIVE_LABEL,
  ACTIVE_TYPES,
  LEADER_LABEL,
  LEADER_TYPES,
  ORB_LABEL,
  SERIES,
  SERIES_LABEL,
  type ActiveType,
  type LeaderType,
} from '../core/skills';
import { ORB_COLOR } from './orbArt';

const RARITIES: Rarity[] = [3, 4, 5];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function FilterBar({ value, onChange }: { value: CardFilter; onChange: (f: CardFilter) => void }) {
  const chip = (on: boolean, label: string, onClick: () => void, color?: string) => (
    <button
      key={label}
      className="chip"
      aria-pressed={on}
      style={on && color ? { background: color, borderColor: color } : undefined}
      onClick={onClick}
    >
      {label}
    </button>
  );
  return (
    <div className="filter">
      <div className="chips">
        {ATTRS.map((a) =>
          chip(value.attrs.includes(a), ORB_LABEL[a], () => onChange({ ...value, attrs: toggle(value.attrs, a) }), ORB_COLOR[a][1]),
        )}
        {RARITIES.map((r) =>
          chip(value.rarities.includes(r), `${r}★`, () => onChange({ ...value, rarities: toggle(value.rarities, r) })),
        )}
      </div>
      <div className="chips">
        {SERIES.map((s) =>
          chip(value.series.includes(s), SERIES_LABEL[s], () => onChange({ ...value, series: toggle(value.series, s) })),
        )}
        {chip(false, '清除', () => onChange(EMPTY_FILTER))}
      </div>
      <div className="selects">
        <select
          aria-label="主動技類型"
          value={value.active}
          onChange={(e) => onChange({ ...value, active: e.target.value as ActiveType | '' })}
        >
          <option value="">主動技：全部</option>
          {ACTIVE_TYPES.map((t) => (
            <option key={t} value={t}>
              {ACTIVE_LABEL[t]}
            </option>
          ))}
        </select>
        <select
          aria-label="隊長技類型"
          value={value.leader}
          onChange={(e) => onChange({ ...value, leader: e.target.value as LeaderType | '' })}
        >
          <option value="">隊長技：全部</option>
          {LEADER_TYPES.map((t) => (
            <option key={t} value={t}>
              {LEADER_LABEL[t]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
