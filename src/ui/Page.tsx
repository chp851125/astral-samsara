import type { ReactNode } from 'react';

export function Page({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return (
    <main className="page">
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
