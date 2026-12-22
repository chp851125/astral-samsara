import { useState } from 'react';
import { DEMO_ENEMIES, DEMO_TEAM } from '../data/demo';
import { BattleView } from './BattleView';
import { Page } from './Page';

export function PlayScreen({ onBack }: { onBack: () => void }) {
  const [round, setRound] = useState(0);
  return (
    <Page title="戰鬥" onBack={onBack}>
      <BattleView
        key={round}
        team={DEMO_TEAM}
        enemies={DEMO_ENEMIES}
        onRestart={() => setRound(round + 1)}
        onExit={onBack}
      />
    </Page>
  );
}
