import type { ReactNode } from 'react';
import type { Series } from '../core/skills';
import { artUrl } from './art';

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
