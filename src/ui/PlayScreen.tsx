import { useRef, useState } from 'react';
import { MOVE_MS, createBoard, resolveBoard, type Board, type Group } from '../core/board';
import { createRng } from '../core/rng';
import { BoardCanvas } from './BoardCanvas';
import { Page } from './Page';
import { ORB_COLOR } from './orbArt';

export function PlayScreen({ onBack }: { onBack: () => void }) {
  const rng = useRef(createRng(Date.now()));
  const [board, setBoard] = useState<Board>(() => createBoard(rng.current));
  const [busy, setBusy] = useState(false);
  const [combo, setCombo] = useState(0);
  const [groups, setGroups] = useState<Group[]>([]);
  const next = useRef<{ board: Board; groups: Group[] }>({ board, groups: [] });

  return (
    <Page title="轉珠練習" onBack={onBack}>
      <div className="combo" aria-live="polite">
        {combo > 0 && <strong key={combo}>{combo} Combo</strong>}
      </div>
      <BoardCanvas
        board={board}
        moveMs={MOVE_MS}
        disabled={busy}
        onRelease={(b) => {
          const steps = resolveBoard(b, rng.current);
          next.current = { board: steps.at(-1)?.board ?? b, groups: steps.flatMap((s) => s.groups) };
          setBusy(true);
          setCombo(0);
          setGroups([]);
          return steps;
        }}
        onCombo={setCombo}
        onSettled={() => {
          setBoard(next.current.board);
          setGroups(next.current.groups);
          setBusy(false);
        }}
      />
      <ul className="group-list">
        {groups.map((g, i) => (
          <li key={i} style={{ background: ORB_COLOR[g.type][1] }}>
            ×{g.count}
          </li>
        ))}
      </ul>
    </Page>
  );
}
