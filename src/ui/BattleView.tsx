import { useEffect, useRef, useState } from 'react';
import {
  canUseSkill,
  dropRule,
  isBound,
  memberDamage,
  moveTime,
  nextAction,
  pickTarget,
  playTurn,
  startBattle,
  useSkill as castSkill,
  type BattleState,
  type Carry,
  type Enemy,
  type EnemyCast,
  type EnemySpec,
  type Fighter,
  type Hit,
  type Strike,
  type TurnResult,
} from '../core/battle';
import { resolveBoard, type Board } from '../core/board';
import { COUNTERS, describeEffect, describeTrigger, EFFECT_LABEL, WHOLE_FIGHT } from '../core/enemySkills';
import { createRng } from '../core/rng';
import { ACTIVE_LABEL, ORB_LABEL } from '../core/skills';
import { BoardCanvas } from './BoardCanvas';
import { CardDialog, Dialog } from './CardDialog';
import { CardArt } from './CardTile';
import { artUrl } from './art';
import { Beams, FLIGHT_MS, SHOT_GAP_MS, type Shot } from './Beams';
import { GLYPH, ORB_COLOR } from './orbArt';

interface Props {
  team: Fighter[];
  waves: EnemySpec[][];
  carry?: Carry;
  /** 顯示在勝利畫面的星魂數，0 不顯示 */
  reward: number;
  onWin: (end: BattleState) => void;
  onLose?: () => void;
  /** 勝利後的主要按鈕，未提供時為「重新開始」 */
  next?: { label: string; go: () => void };
  onRestart: () => void;
  onExit: () => void;
}
interface Show {
  hits: Hit[];
  strikes: Strike[];
  casts: EnemyCast[];
  heal: number;
  hurt: number;
  leaderMult: number;
  shots: Shot[];
}

const NOTHING: Show = { hits: [], strikes: [], casts: [], heal: 0, hurt: 0, leaderMult: 1, shots: [] };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const damageText = (n: number) => (n >= 100000 ? `${(n / 10000).toFixed(1)}萬` : n);
/** 各隊員依序出手的延遲；持續傷害排在最後 */
function shotDelay(hits: Hit[], member: number): number {
  const order = [...new Set(hits.map((h) => h.member))];
  return order.indexOf(member) * SHOT_GAP_MS;
}
const leftText = (left: number) => (left >= WHOLE_FIGHT ? '∞' : left);

export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="bar">
      <i style={{ width: `${(100 * value) / max}%`, background: color }} />
    </div>
  );
}

export function BattleView({ team, waves, carry, reward, onWin, onLose, next, onRestart, onExit }: Props) {
  const rng = useRef(createRng(Date.now()));
  const [begin] = useState(() => startBattle(team, waves, rng.current, carry));
  const [state, setState] = useState(begin.state);
  const [board, setBoard] = useState<Board>(begin.board);
  const [busy, setBusy] = useState(begin.casts.length > 0);
  const [combo, setCombo] = useState(0);
  const [target, setTarget] = useState(0);
  const [member, setMember] = useState<number | null>(null);
  const [foe, setFoe] = useState<number | null>(null);
  const [show, setShow] = useState<Show>({ ...NOTHING, casts: begin.casts });
  /** 上一次攻擊各隊員的傷害，保留到下次出手 */
  const [dealt, setDealt] = useState<(number | null)[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<{ result: TurnResult; board: Board } | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    if (begin.casts.length > 0) {
      void wait(1500).then(() => {
        if (!alive.current) return;
        setShow(NOTHING);
        setBusy(false);
      });
    }
    return () => {
      alive.current = false;
    };
  }, [begin]);

  /** 播放我方攻擊，光束命中時才扣血 */
  const volley = async (hits: Hit[], mid: BattleState, extra: Partial<Show> = {}) => {
    const shots = hits
      .filter((h) => h.member >= 0)
      .map((h) => ({
        from: `[data-member="${h.member}"]`,
        to: `[data-enemy="${h.enemy}"]`,
        color: ORB_COLOR[team[h.member].attr],
        delay: shotDelay(hits, h.member),
      }));
    setDealt(memberDamage(hits, team.length));
    setShow({ ...NOTHING, ...extra, hits, shots });
    await wait(FLIGHT_MS);
    if (!alive.current) return;
    setState(mid);
    await wait(Math.max(0, ...hits.map((h) => shotDelay(hits, h.member))) + 750);
  };

  /** 播放敵方行動或換波，最後交還操作 */
  const finish = async (end: BattleState, endBoard: Board, show: Show) => {
    setCombo(0);
    setShow(show);
    setState(end);
    setBoard(endBoard);
    if (show.casts.length > 0) await wait(1300);
    else if (show.strikes.length > 0 || show.hurt > 0) await wait(700);
    if (!alive.current) return;
    setShow(NOTHING);
    setBusy(false);
    if (end.outcome === 'win') onWin(end);
    if (end.outcome === 'lose') onLose?.();
  };

  const settle = async () => {
    const { result, board: resolved } = pending.current!;
    setBoard(resolved);
    const { heal, leaderMult } = result;
    if (result.hits.length > 0) await volley(result.hits, result.mid, { heal, leaderMult });
    else {
      setShow({ ...NOTHING, heal, leaderMult });
      setState(result.mid);
      if (heal > 0) await wait(900);
    }
    if (!alive.current) return;
    const hurt = result.selfDamage + result.strikes.reduce((sum, s) => sum + s.damage, 0);
    await finish(result.state, result.board, { ...NOTHING, strikes: result.strikes, casts: result.casts, hurt, shots: result.strikes.map((s) => ({
        from: `[data-enemy="${s.enemy}"]`,
        to: '.party',
        color: ORB_COLOR[state.enemies[s.enemy].attr],
        delay: 0,
      })) });
  };

  const cast = async (who: number) => {
    const r = castSkill(state, board, who, rng.current);
    setMember(null);
    setBoard(r.board);
    setBusy(true);
    if (r.hits.length > 0) {
      await volley(r.hits, r.mid);
      if (!alive.current) return;
    }
    await finish(r.state, r.board, { ...NOTHING, casts: r.casts });
  };

  const aim = pickTarget(state.enemies, target);
  const best = Math.max(...dealt.map((d) => d ?? 0));
  const ended = state.outcome !== 'ongoing' && !busy;

  return (
    <div ref={root} className={`battle${show.strikes.length > 0 ? ' shaken' : ''}`}>
      <Beams shots={show.shots} root={root} />
      <p className="wave">
        {state.waves.length > 1 && `第 ${state.wave + 1} / ${state.waves.length} 波　`}第 {state.turn} 回合
      </p>
      <div className="enemies">
        {state.enemies.map((e, i) => (
          <div key={`${state.wave}-${i}`} className={`enemy-box${e.boss ? ' boss' : ''}`}>
            <button
              data-enemy={i}
              className={`enemy${i === aim ? ' aimed' : ''}${e.hp <= 0 ? ' dead' : ''}${show.strikes.some((s) => s.enemy === i) ? ' striking' : ''}${show.hits.some((h) => h.enemy === i && h.kind === 'hit') ? ' struck' : ''}`}
              onClick={() => (i === aim ? setFoe(i) : setTarget(i))}
              disabled={e.hp <= 0}
              aria-label={`${e.name}，${ORB_LABEL[e.attr]}屬性，${e.countdown} 回合後行動`}
            >
              <span className="cd">{e.countdown}</span>
              <EnemyArt enemy={e} />
              <span className="enemy-name">{e.name}</span>
              <Bar value={e.hp} max={e.maxHp} color={ORB_COLOR[e.attr][1]} />
              <span className="guards">
                {e.guards.map(({ effect, left }) => (
                  <span key={effect.type}>
                    {EFFECT_LABEL[effect.type]}
                    {(effect.type === 'attrShield' || effect.type === 'absorbAttr') && ORB_LABEL[effect.attr]}
                    {effect.type === 'comboShield' && effect.combo} {leftText(left)}
                  </span>
                ))}
              </span>
              <span className="hits">
                {show.hits.map((h, k) =>
                  h.enemy === i ? (
                    <b
                      key={k}
                      style={{
                        color: h.member < 0 ? '#c9f27a' : ORB_COLOR[team[h.member].attr][0],
                        animationDelay: `${shotDelay(show.hits, h.member) + FLIGHT_MS}ms`,
                      }}
                    >
                      {h.kind === 'block' ? '擋下' : h.kind === 'absorb' ? `吸收 +${h.damage}` : h.damage}
                    </b>
                  ) : null,
                )}
              </span>
            </button>
            {e.hp > 0 && (
              <button className="enemy-info" onClick={() => setFoe(i)} aria-label={`查看${e.name}的技能`}>
                i
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="combo" aria-live="polite">
        {show.casts.length > 0 ? (
          <div className="casts">
            {show.casts.slice(0, 3).map((c, i) => (
              <span key={i}>
                {c.name}【{EFFECT_LABEL[c.effect.type]}】
              </span>
            ))}
          </div>
        ) : (
          combo > 0 && (
            <strong key={combo}>
              {combo} Combo
              {show.leaderMult > 1 && <small>　隊長技 ×{Number(show.leaderMult.toFixed(2))}</small>}
            </strong>
          )
        )}
      </div>

      <div className="party">
        {team.map((f, i) => (
          <button
            key={i}
            data-member={i}
            style={{ animationDelay: `${Math.max(0, shotDelay(show.hits, i))}ms` }}
            className={`member${show.hits.some((h) => h.member === i) ? ' acting' : ''}${canUseSkill(state, i) ? ' ready' : ''}`}
            onClick={() => setMember(i)}
            disabled={busy}
          >
            <CardArt card={f} />
            {(i === 0 || i === team.length - 1) && <span className="tag">{i === 0 ? '隊長' : '戰友'}</span>}
            {dealt[i] != null && (
              <b
                className={`dealt${best > 0 && dealt[i] === best ? ' best' : ''}`}
                style={{ color: ORB_COLOR[f.attr][0], animationDelay: `${Math.max(0, shotDelay(show.hits, i))}ms` }}
              >
                {damageText(dealt[i])}
              </b>
            )}
            {state.cooldowns[i] > 0 && <span className="member-cd">{state.cooldowns[i]}</span>}
          </button>
        ))}
      </div>
      <div className="team-hp">
        <Bar value={state.hp} max={state.maxHp} color="#f0709f" />
        <span>
          {state.hp} / {state.maxHp}
          {show.heal > 0 && <b className="heal"> +{show.heal}</b>}
          {show.hurt > 0 && <b className="hurt"> −{show.hurt}</b>}
        </span>
      </div>
      <div className="effects">
        {state.freeSec > 0 && <span className="chip">自由轉珠 {state.freeSec} 秒</span>}
        {state.binds.map(({ effect, left }) => (
          <span key={effect.type} className="chip bad">
            {EFFECT_LABEL[effect.type]} {left}
          </span>
        ))}
        {state.veil && <span className="chip bad">黑幕 {state.veil.left}</span>}
        {state.buffs.map((e, i) => (
          <span key={i} className="chip">
            {e.skill.type === 'boost' ? `${ORB_LABEL[e.skill.attr]}增傷` : ACTIVE_LABEL[e.skill.type]} {e.left}
          </span>
        ))}
      </div>

      <BoardCanvas
        board={board}
        veil={state.veil?.cells}
        moveMs={moveTime(state)}
        disabled={busy || state.outcome !== 'ongoing'}
        onRelease={(b) => {
          if (state.freeSec > 0) {
            setState({ ...state, freeSec: 0 });
            setBoard(b);
            return null;
          }
          const steps = resolveBoard(b, rng.current, dropRule(state));
          const resolved = steps.at(-1)?.board ?? b;
          const groups = steps.flatMap((s) => s.groups);
          pending.current = { result: playTurn(state, resolved, groups, aim, rng.current), board: resolved };
          setBusy(true);
          setCombo(0);
          setDealt([]);
          return steps;
        }}
        onCombo={setCombo}
        onSettled={settle}
      />

      {member !== null && (
        <CardDialog card={team[member]} onClose={() => setMember(null)}>
          <button className="btn" disabled={busy || !canUseSkill(state, member)} onClick={() => cast(member)}>
            {state.cooldowns[member] > 0
              ? `還需 ${state.cooldowns[member]} 回合`
              : isBound(state, 'sealActive') && !canUseSkill(state, member)
                ? '主動技被封印'
                : '發動主動技'}
          </button>
        </CardDialog>
      )}
      {foe !== null && state.enemies[foe]?.hp > 0 && <EnemyDialog enemy={state.enemies[foe]} onClose={() => setFoe(null)} />}

      {ended && (
        <Dialog>
          <h2>{state.outcome === 'win' ? '勝利' : '戰敗'}</h2>
          <p>共 {state.turn - 1} 回合</p>
          {state.outcome === 'win' && reward > 0 && <p className="souls">✦ 星魂 +{reward}</p>}
          {state.outcome === 'win' && next ? (
            <button className="btn" onClick={next.go}>
              {next.label}
            </button>
          ) : (
            <button className="btn" onClick={onRestart}>
              重新開始
            </button>
          )}
          <button className="btn ghost" onClick={onExit}>
            離開
          </button>
        </Dialog>
      )}
    </div>
  );
}

function EnemyArt({ enemy }: { enemy: EnemySpec }) {
  const src = artUrl('enemies', enemy.id);
  const [light, base, dark] = ORB_COLOR[enemy.attr];
  if (src) return <img className="enemy-art" src={src} alt="" draggable={false} />;
  return (
    <span className="enemy-art sigil" style={{ background: `radial-gradient(circle, ${base}, ${dark} 70%)`, borderColor: light }}>
      <svg viewBox="0 0 24 24" fill={light} aria-hidden="true">
        <path d={GLYPH[enemy.attr]} />
      </svg>
    </span>
  );
}

function EnemyDialog({ enemy: e, onClose }: { enemy: Enemy; onClose: () => void }) {
  const upcoming = nextAction(e);
  return (
    <Dialog onClose={onClose}>
      <h2>{e.name}</h2>
      <p>
        {ORB_LABEL[e.attr]}屬性　生命 {e.hp} / {e.maxHp}
        <br />
        攻擊 {e.atk}　防禦 {e.def}
      </p>
      <p>
        {e.countdown} 回合後行動
        {upcoming && `：${EFFECT_LABEL[upcoming.effect.type]}`}
      </p>
      {e.guards.map(({ effect, left }) => (
        <div className="skill" key={effect.type}>
          <h4>
            生效中　{EFFECT_LABEL[effect.type]}
            <small>{left >= WHOLE_FIGHT ? '整場' : `剩 ${left} 回合`}</small>
          </h4>
          <p>{describeEffect(effect)}</p>
        </div>
      ))}
      {e.skills.length === 0 && <p className="muted">沒有特殊技能</p>}
      {e.skills.map(({ trigger, effect }, i) => (
        <div className="skill" key={i}>
          <h4>
            {EFFECT_LABEL[effect.type]}
            <small>
              {describeTrigger(trigger)}
              {e.fired.includes(i) && '（已觸發）'}
            </small>
          </h4>
          <p>{describeEffect(effect)}</p>
          <p className="muted">反制：{COUNTERS[effect.type].map((t) => ACTIVE_LABEL[t]).join('、')}</p>
        </div>
      ))}
      <button className="btn ghost" onClick={onClose}>
        關閉
      </button>
    </Dialog>
  );
}
