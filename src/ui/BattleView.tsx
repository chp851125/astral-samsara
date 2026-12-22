import { useEffect, useRef, useState } from 'react';
import { createBattle, pickTarget, playTurn, type Enemy, type Fighter, type TurnResult } from '../core/battle';
import { MOVE_MS, createBoard, resolveBoard } from '../core/board';
import { createRng } from '../core/rng';
import { BoardCanvas } from './BoardCanvas';
import { ORB_COLOR } from './orbArt';

interface Props {
  team: Fighter[];
  enemies: Omit<Enemy, 'hp' | 'countdown'>[];
  onRestart: () => void;
  onExit: () => void;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="bar">
      <i style={{ width: `${(100 * value) / max}%`, background: color }} />
    </div>
  );
}

export function BattleView({ team, enemies, onRestart, onExit }: Props) {
  const rng = useRef(createRng(Date.now()));
  const [state, setState] = useState(() => createBattle(team, enemies));
  const [board, setBoard] = useState(() => createBoard(rng.current));
  const [busy, setBusy] = useState(false);
  const [combo, setCombo] = useState(0);
  const [target, setTarget] = useState(0);
  const [show, setShow] = useState<{ result: TurnResult; phase: 'ally' | 'enemy' } | null>(null);
  const pending = useRef<{ result: TurnResult; board: typeof board } | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const settle = async () => {
    const { result, board: nextBoard } = pending.current!;
    setBoard(nextBoard);
    setShow({ result, phase: 'ally' });
    const damaged = result.state.enemies.map((e, i) => ({ ...e, countdown: state.enemies[i].countdown }));
    setState((s) => ({ ...s, hp: s.hp + result.heal, enemies: damaged }));
    if (result.hits.length || result.heal) await wait(900);
    if (!alive.current) return;
    setShow({ result, phase: 'enemy' });
    setState(result.state);
    if (result.strikes.length) await wait(700);
    if (!alive.current) return;
    setShow(null);
    setBusy(false);
  };

  const aim = pickTarget(state.enemies, target);
  const hits = show?.phase === 'ally' ? show.result.hits : [];
  const strikes = show?.phase === 'enemy' ? show.result.strikes : [];
  const ended = state.outcome !== 'ongoing' && !busy;

  return (
    <div className="battle">
      <div className="enemies">
        {state.enemies.map((e, i) => (
          <button
            key={i}
            className={`enemy${i === aim ? ' aimed' : ''}${e.hp <= 0 ? ' dead' : ''}${strikes.some((s) => s.enemy === i) ? ' striking' : ''}`}
            onClick={() => setTarget(i)}
            disabled={e.hp <= 0}
          >
            <span className="cd">{e.countdown}</span>
            <span className="orb-dot" style={{ background: ORB_COLOR[e.attr][1] }} />
            <span className="enemy-name">{e.name}</span>
            <Bar value={e.hp} max={e.maxHp} color={ORB_COLOR[e.attr][1]} />
            <span className="hits">
              {hits.map((h, k) =>
                h.enemy === i ? (
                  <b key={k} style={{ color: ORB_COLOR[team[h.member].attr][0], animationDelay: `${k * 70}ms` }}>
                    {h.damage}
                  </b>
                ) : null,
              )}
            </span>
          </button>
        ))}
      </div>

      <div className="combo" aria-live="polite">
        {combo > 0 && <strong key={combo}>{combo} Combo</strong>}
      </div>

      <div className="party">
        {team.map((f, i) => (
          <div
            key={i}
            className={`member${hits.some((h) => h.member === i) ? ' acting' : ''}`}
            style={{ borderColor: ORB_COLOR[f.attr][1] }}
          >
            {f.name}
          </div>
        ))}
      </div>
      <div className="team-hp">
        <Bar value={state.hp} max={state.maxHp} color="#f0709f" />
        <span>
          {state.hp} / {state.maxHp}
          {show?.phase === 'ally' && show.result.heal > 0 && <b className="heal"> +{show.result.heal}</b>}
          {strikes.length > 0 && <b className="hurt"> −{strikes.reduce((sum, s) => sum + s.damage, 0)}</b>}
        </span>
      </div>

      <BoardCanvas
        board={board}
        moveMs={MOVE_MS}
        disabled={busy || state.outcome !== 'ongoing'}
        onRelease={(b) => {
          const steps = resolveBoard(b, rng.current);
          const groups = steps.flatMap((s) => s.groups);
          pending.current = { result: playTurn(state, groups, aim), board: steps.at(-1)?.board ?? b };
          setBusy(true);
          setCombo(0);
          return steps;
        }}
        onCombo={setCombo}
        onSettled={settle}
      />

      {ended && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="dialog">
            <h2>{state.outcome === 'win' ? '勝利' : '戰敗'}</h2>
            <p>共 {state.turn - 1} 回合</p>
            <button className="btn" onClick={onRestart}>
              重新開始
            </button>
            <button className="btn ghost" onClick={onExit}>
              離開
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
