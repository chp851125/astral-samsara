import { useState } from 'react';
import { isUnlocked, stageReward, winStage } from '../core/progress';
import { battleTeam, type SaveData } from '../core/save';
import { SERIES, type Series } from '../core/skills';
import {
  DIFFICULTIES,
  DIFFICULTY_LABEL,
  STAGES_PER_REGION,
  stageId,
  stageWaves,
  type Difficulty,
  type StageRef,
} from '../core/stages';
import { REGION_LABEL, STAGES } from '../data/enemies';
import { BattleView } from './BattleView';
import { NeedTeam } from './NeedTeam';
import { BattlePage, Page } from './Page';
import { usePersisted } from './usePersisted';

interface Props {
  save: SaveData;
  onSave: (save: SaveData) => void;
  onBack: () => void;
  onTeam: () => void;
}

export function StageScreen({ save, onSave, onBack, onTeam }: Props) {
  const [view, setView] = usePersisted<{ region: Series; difficulty: Difficulty }>('stage-view', {
    region: 'astral',
    difficulty: 'easy',
  });
  const [stage, setStage] = useState<StageRef | null>(null);

  if (stage) return <StageBattle save={save} onSave={onSave} stage={stage} onExit={() => setStage(null)} />;
  if (!battleTeam(save)) return <NeedTeam title="關卡" onBack={onBack} onTeam={onTeam} />;
  return (
    <Page title="關卡" scene={view.region} onBack={onBack}>
      <div className="tabs">
        {SERIES.map((r) => (
          <button key={r} className="chip" aria-pressed={r === view.region} onClick={() => setView({ ...view, region: r })}>
            {REGION_LABEL[r]}
          </button>
        ))}
      </div>
      <div className="tabs">
        {DIFFICULTIES.map((d) => (
          <button
            key={d}
            className="chip"
            aria-pressed={d === view.difficulty}
            onClick={() => setView({ ...view, difficulty: d })}
          >
            {DIFFICULTY_LABEL[d]}
          </button>
        ))}
      </div>
      {Array.from({ length: STAGES_PER_REGION }, (_, index) => {
        const s: StageRef = { ...view, index };
        const open = isUnlocked(save, s);
        const reward = stageReward(save, s);
        return (
          <button key={index} className="btn mode" disabled={!open} onClick={() => setStage(s)}>
            <strong>
              {index + 1}　{STAGES[view.region][index].name}
              {save.cleared.includes(stageId(s)) && '　✓'}
            </strong>
            <span className="muted">
              {open ? `Boss：${STAGES[view.region][index].boss}` : '先通過前一關與較低難度'}
              {reward > 0 && `　✦ ${reward}`}
            </span>
          </button>
        );
      })}
    </Page>
  );
}

interface BattleProps {
  save: SaveData;
  onSave: (save: SaveData) => void;
  stage: StageRef;
  onExit: () => void;
}

function StageBattle({ save, onSave, stage, onExit }: BattleProps) {
  const [round, setRound] = useState(0);
  const [team] = useState(() => battleTeam(save)!);
  const [reward, setReward] = useState(0);
  return (
    <BattlePage
      title={`${STAGES[stage.region][stage.index].name}（${DIFFICULTY_LABEL[stage.difficulty]}）`}
      scene={stage.region}
      warning="會離開這一關，本次戰鬥沒有獎勵。"
      onGiveUp={onExit}
    >
      <BattleView
        key={round}
        team={team}
        waves={stageWaves(stage)}
        reward={reward}
        onWin={() => {
          setReward(stageReward(save, stage));
          onSave(winStage(save, stage));
        }}
        onRestart={() => setRound(round + 1)}
        onExit={onExit}
      />
    </BattlePage>
  );
}
