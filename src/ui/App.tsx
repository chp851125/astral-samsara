import { useState } from 'react';
import { CodexScreen } from './CodexScreen';
import { Page } from './Page';
import { PlayScreen } from './PlayScreen';
import { TeamScreen } from './TeamScreen';

type Screen = 'home' | 'play' | 'codex' | 'team' | 'tower';

const MENU: { id: Exclude<Screen, 'home'>; label: string }[] = [
  { id: 'play', label: '開始遊戲' },
  { id: 'codex', label: '圖鑑' },
  { id: 'team', label: '隊伍' },
  { id: 'tower', label: '塔' },
];

export function App() {
  const [screen, setScreen] = useState<Screen>('home');

  const home = () => setScreen('home');
  if (screen === 'play') return <PlayScreen onBack={home} onTeam={() => setScreen('team')} />;
  if (screen === 'codex') return <CodexScreen onBack={home} />;
  if (screen === 'team') return <TeamScreen onBack={home} />;
  if (screen !== 'home') {
    return <Page title={MENU.find((m) => m.id === screen)!.label} onBack={home} />;
  }
  return (
    <main className="page home">
      <h1>星界輪迴</h1>
      <nav className="menu">
        {MENU.map((m) => (
          <button key={m.id} className="btn" onClick={() => setScreen(m.id)}>
            {m.label}
          </button>
        ))}
      </nav>
    </main>
  );
}
