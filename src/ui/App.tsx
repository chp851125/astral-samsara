import { useState } from 'react';
import { MODE_LABEL, type SaveData } from '../core/save';
import { CodexScreen } from './CodexScreen';
import { GachaScreen } from './GachaScreen';
import { NewGameScreen } from './NewGameScreen';
import { Backdrop } from './Page';
import { SaveScreen } from './SaveScreen';
import { StageScreen } from './StageScreen';
import { writeSlot } from './storage';
import { TeamScreen } from './TeamScreen';
import { TowerScreen } from './TowerScreen';

type Screen = 'home' | 'saves' | 'new' | 'play' | 'gacha' | 'codex' | 'team' | 'tower';
type MenuItem = { id: Screen; label: string };

const TITLE_MENU: MenuItem[] = [
  { id: 'saves', label: '開始遊戲' },
  { id: 'codex', label: '圖鑑' },
];
const GAME_MENU: MenuItem[] = [
  { id: 'play', label: '關卡' },
  { id: 'tower', label: '塔' },
  { id: 'team', label: '隊伍' },
  { id: 'gacha', label: '抽卡' },
  { id: 'codex', label: '圖鑑' },
  { id: 'saves', label: '存檔' },
];

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [slot, setSlot] = useState(0);
  const [save, setSave] = useState<SaveData | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const home = () => setScreen('home');

  const commit = (next: SaveData, at = slot) => {
    const stamped = { ...next, updatedAt: Date.now() };
    setSlot(at);
    setSave(stamped);
    setSaveFailed(!writeSlot(at, stamped));
  };

  if (screen === 'saves') {
    return (
      <SaveScreen
        onBack={home}
        onLoad={(at, s) => {
          commit(s, at);
          home();
        }}
        onNew={(at) => {
          setSlot(at);
          setSave(null);
          setScreen('new');
        }}
      />
    );
  }
  if (screen === 'new') {
    return (
      <NewGameScreen
        onBack={() => setScreen('saves')}
        onStart={(s) => {
          commit(s);
          home();
        }}
      />
    );
  }
  if (screen === 'codex') return <CodexScreen onBack={home} owned={save?.owned} />;
  if (save) {
    const team = () => setScreen('team');
    if (screen === 'play') return <StageScreen save={save} onSave={commit} onBack={home} onTeam={team} />;
    if (screen === 'tower') return <TowerScreen save={save} onSave={commit} onBack={home} onTeam={team} />;
    if (screen === 'gacha') return <GachaScreen save={save} onSave={commit} onBack={home} />;
    if (screen === 'team') return <TeamScreen save={save} onSave={commit} onBack={home} />;
  }
  return (
    <main className="page home">
      <Backdrop scene="home" />
      <div className="crest">
        <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="100" cy="100" r="96" />
          <circle cx="100" cy="100" r="88" strokeDasharray="2 9" strokeWidth="4" />
          <circle cx="100" cy="100" r="70" />
          <path d="M100 12 L188 100 L100 188 L12 100 Z M38 38 H162 V162 H38 Z" />
          <circle cx="100" cy="100" r="44" strokeDasharray="1 6" strokeWidth="3" />
        </svg>
        <h1>星界輪迴</h1>
      </div>
      {save && (
        <p className="status">
          存檔 {slot + 1}　{MODE_LABEL[save.mode]}　✦ {save.souls}
        </p>
      )}
      {saveFailed && <p className="hurt">無法寫入瀏覽器儲存空間，請用「存檔」匯出進度。</p>}
      <nav className={save ? 'menu two' : 'menu'}>
        {(save ? GAME_MENU : TITLE_MENU).map((m) => (
          <button key={m.id} className="btn" onClick={() => setScreen(m.id)}>
            {m.label}
          </button>
        ))}
      </nav>
    </main>
  );
}
