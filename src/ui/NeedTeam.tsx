import { Page } from './Page';

export function NeedTeam({ title, onBack, onTeam }: { title: string; onBack: () => void; onTeam: () => void }) {
  return (
    <Page title={title} onBack={onBack}>
      <p>目前隊伍尚未滿 6 人，請先完成配隊。</p>
      <button className="btn" onClick={onTeam}>
        前往配隊
      </button>
    </Page>
  );
}
