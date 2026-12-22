import { useRef, useState } from 'react';
import { DRAW_COST, RATES, type DrawResult } from '../core/gacha';
import { createRng } from '../core/rng';
import { drawWithSouls, isDrawForFun, type SaveData } from '../core/save';
import { DrawReveal } from './DrawReveal';
import { Page } from './Page';

interface Props {
  save: SaveData;
  onSave: (save: SaveData) => void;
  onBack: () => void;
}

export function GachaScreen({ save, onSave, onBack }: Props) {
  const rng = useRef(createRng(Date.now()));
  const [results, setResults] = useState<DrawResult[] | null>(null);
  const fun = isDrawForFun(save.mode);
  if (results) return <DrawReveal results={results} plain={fun} onClose={() => setResults(null)} />;

  const draw = (n: number) => {
    const r = drawWithSouls(save, n, rng.current);
    if (r.save !== save) onSave(r.save);
    setResults(r.results);
  };
  return (
    <Page title="抽卡" onBack={onBack}>
      <div className="gacha">
        <p className="souls">✦ {fun ? '∞' : save.souls} 星魂</p>
        {[1, 10].map((n) => (
          <button key={n} className="btn" disabled={!fun && save.souls < n * DRAW_COST} onClick={() => draw(n)}>
            抽 {n} 次{!fun && `（${n * DRAW_COST} 星魂）`}
          </button>
        ))}
        <p className="muted">
          機率　3★ {RATES[3] * 100}%　4★ {RATES[4] * 100}%　5★ {RATES[5] * 100}%
        </p>
        <p className="muted">
          {fun ? '此模式的抽卡純娛樂，不影響持有角色。' : '重複角色會升級（上限 10 級，每級能力 +5%），滿級後退還 1 星魂。'}
        </p>
      </div>
    </Page>
  );
}
