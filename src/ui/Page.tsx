import { useState, type ReactNode } from 'react';
import type { Series } from '../core/skills';
import { artUrl } from './art';
import { Dialog } from './CardDialog';

/** 全畫面背景：有圖用圖，沒有則為 CSS 星空 */
export function Backdrop({ scene }: { scene: 'home' | Series }) {
  const src = artUrl('bg', scene);
  return (
    <div
      className={`backdrop ${scene}`}
      style={src ? { backgroundImage: `linear-gradient(#0b103066, #0b1030cc), url(${src})` } : undefined}
    />
  );
}

interface Props {
  title: string;
  onBack: () => void;
  scene?: Series;
  children?: ReactNode;
}

export function Page({ title, onBack, scene, children }: Props) {
  return (
    <main className="page">
      <Backdrop scene={scene ?? 'home'} />
      <header className="page-head">
        <button className="btn-back" onClick={onBack} aria-label="返回">
          ‹
        </button>
        <h2>{title}</h2>
      </header>
      {children}
    </main>
  );
}

interface BattlePageProps {
  title: string;
  scene: Series;
  /** 放棄的後果，顯示在確認視窗 */
  warning: string;
  onGiveUp: () => void;
  children: ReactNode;
}

/** 戰鬥中沒有返回鍵，只能確認放棄後離開 */
export function BattlePage({ title, scene, warning, onGiveUp, children }: BattlePageProps) {
  const [asking, setAsking] = useState(false);
  return (
    <main className="page">
      <Backdrop scene={scene} />
      <header className="page-head">
        <h2>{title}</h2>
        <button className="btn-quit" onClick={() => setAsking(true)}>
          放棄
        </button>
      </header>
      {children}
      {asking && (
        <Dialog onClose={() => setAsking(false)}>
          <h2>放棄挑戰？</h2>
          <p>{warning}</p>
          <button className="btn" onClick={() => setAsking(false)}>
            繼續戰鬥
          </button>
          <button className="btn ghost" onClick={onGiveUp}>
            確定放棄
          </button>
        </Dialog>
      )}
    </main>
  );
}
