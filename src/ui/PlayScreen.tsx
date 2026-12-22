import { useState } from 'react';
import { emptyTeams, isTeamReady } from '../core/cards';
import { CARD_BY_ID } from '../data/cards';
import { DEMO_ENEMIES } from '../data/demo';
import { BattleView } from './BattleView';
import { Page } from './Page';
import { usePersisted } from './usePersisted';

export function PlayScreen({ onBack, onTeam }: { onBack: () => void; onTeam: () => void }) {
  const [round, setRound] = useState(0);
  const [book] = usePersisted('teams', emptyTeams());
  const team = book.teams[book.current];

  if (!isTeamReady(team)) {
    return (
      <Page title="戰鬥" onBack={onBack}>
        <p>隊伍 {book.current + 1} 尚未滿 6 人，請先完成配隊。</p>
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
        team={team.map((id) => CARD_BY_ID.get(id!)!)}
        enemies={DEMO_ENEMIES}
        onRestart={() => setRound(round + 1)}
        onExit={onBack}
      />
    </Page>
  );
}
