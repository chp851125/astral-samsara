import { useState } from 'react';
import { battleTeam, isDrawForFun, type SaveData } from '../core/save';
import { DEMO_ENEMIES } from '../data/demo';
import { BattleView } from './BattleView';
import { Page } from './Page';

const DEMO_REWARD = 5;

interface Props {
  save: SaveData;
  onSave: (save: SaveData) => void;
  onBack: () => void;
  onTeam: () => void;
}

export function PlayScreen({ save, onSave, onBack, onTeam }: Props) {
  const [round, setRound] = useState(0);
  const [team] = useState(() => battleTeam(save));

  if (!team) {
    return (
      <Page title="戰鬥" onBack={onBack}>
        <p>隊伍 {save.teams.current + 1} 尚未滿 6 人，請先完成配隊。</p>
        <button className="btn" onClick={onTeam}>
          前往配隊
        </button>
      </Page>
    );
  }
  return (
    <Page title="戰鬥" onBack={onBack}>
      <BattleView
        key={round}
        team={team}
        enemies={DEMO_ENEMIES}
        reward={isDrawForFun(save.mode) ? 0 : DEMO_REWARD}
        onWin={() => !isDrawForFun(save.mode) && onSave({ ...save, souls: save.souls + DEMO_REWARD })}
        onRestart={() => setRound(round + 1)}
        onExit={onBack}
      />
    </Page>
  );
}
