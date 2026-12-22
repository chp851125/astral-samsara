import { useEffect, useRef, useState } from 'react';
import {
  canUseSkill,
  createBattle,
  moveTime,
  pickTarget,
  playTurn,
  useSkill as castSkill,
  type EnemySpec,
  type Fighter,
  type Hit,
  type TurnResult,
} from '../core/battle';
import { createBoard, resolveBoard } from '../core/board';
import { createRng } from '../core/rng';
import { ACTIVE_LABEL, ORB_LABEL } from '../core/skills';
import { BoardCanvas } from './BoardCanvas';
import { CardDialog } from './CardDialog';
import { CardArt } from './CardTile';
import { ORB_COLOR } from './orbArt';

interface Props {
  team: Fighter[];
  enemies: EnemySpec[];
  /** 顯示在勝利畫面的星魂數，0 不顯示 */
  reward: number;
  onWin: () => void;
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

export function BattleView({ team, enemies, reward, onWin, onRestart, onExit }: Props) {
  const rng = useRef(createRng(Date.now()));
  const [state, setState] = useState(() => createBattle(team, enemies));
  const [board, setBoard] = useState(() => createBoard(rng.current));
  const [busy, setBusy] = useState(false);
  const [combo, setCombo] = useState(0);
  const [target, setTarget] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [skillHits, setSkillHits] = useState<Hit[]>([]);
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
    if (result.state.outcome === 'win') onWin();
  };

  const cast = async (member: number) => {
    const r = castSkill(state, board, member, rng.current);
    setOpen(null);
    setState(r.state);
    setBoard(r.board);
    if (r.hits.length === 0) return;
    setBusy(true);
    setSkillHits(r.hits);
    await wait(800);
    if (!alive.current) return;
    setSkillHits([]);
    setBusy(false);
    if (r.state.outcome === 'win') onWin();
  };

  const aim = pickTarget(state.enemies, target);
  const hits = show?.phase === 'ally' ? show.result.hits : skillHits;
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
                  <b key={k} style={{ color: h.member < 0 ? '#c9f27a' : ORB_COLOR[team[h.member].attr][0], animationDelay: `${k * 70}ms` }}>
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
          <button
            key={i}
            className={`member${hits.some((h) => h.member === i) ? ' acting' : ''}${canUseSkill(state, i) ? ' ready' : ''}`}
            onClick={() => setOpen(i)}
            disabled={busy}
          >
            <CardArt card={f} />
            {state.cooldowns[i] > 0 && <span className="member-cd">{state.cooldowns[i]}</span>}
          </button>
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

      <div className="effects">
        {state.effects.map((e, i) => (
          <span key={i} className="chip">
            {e.skill.type === 'boost' ? `${ORB_LABEL[e.skill.attr]}增傷` : ACTIVE_LABEL[e.skill.type]} {e.left}
          </span>
        ))}
      </div>

      <BoardCanvas
        board={board}
        moveMs={moveTime(state)}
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

      {open !== null && (
        <CardDialog card={team[open]} onClose={() => setOpen(null)}>
          <button className="btn" disabled={!canUseSkill(state, open)} onClick={() => cast(open)}>
            {state.cooldowns[open] > 0 ? `還需 ${state.cooldowns[open]} 回合` : '發動主動技'}
          </button>
        </CardDialog>
      )}

      {ended && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="dialog">
            <h2>{state.outcome === 'win' ? '勝利' : '戰敗'}</h2>
            <p>共 {state.turn - 1} 回合</p>
            {state.outcome === 'win' && reward > 0 && <p className="souls">✦ 星魂 +{reward}</p>}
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
