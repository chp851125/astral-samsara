import { useEffect, useRef } from 'react';
import { CELLS, COLS, ROWS, colOf, rowOf, swap, type Board, type ResolveStep } from '../core/board';
import { drawMark, drawPlus, ORB_COLOR, orbSprite } from './orbArt';

const BAR = 0.16; // 時間條高度（以格為單位）
const CLEAR_MS = 260;
const FALL_MS = 280;

interface Props {
  board: Board;
  /** 被黑幕蓋住的格子 */
  veil?: number[];
  moveMs: number;
  disabled?: boolean;
  /** 轉珠結束，回傳要播放的消除過程；null 表示不結算 */
  onRelease: (board: Board) => ResolveStep[] | null;
  onCombo: (combo: number) => void;
  /** 消除動畫播完 */
  onSettled: () => void;
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'drag'; pointer: number; at: number; x: number; y: number; start: number | null }
  | { kind: 'clear'; steps: ResolveStep[]; step: number; group: number; t0: number }
  | { kind: 'fall'; steps: ResolveStep[]; step: number; t0: number };

export function BoardCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const boardRef = useRef(props.board);
  const wakeRef = useRef<() => void>(() => {});

  // 只在 board 換新時同步；停用狀態改變時不可蓋回轉珠前的盤面
  useEffect(() => {
    boardRef.current = props.board;
  }, [props.board]);
  useEffect(() => wakeRef.current(), [props.board, props.disabled, props.veil]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const g = canvas.getContext('2d')!;
    let phase: Phase = { kind: 'idle' };
    let combo = 0;
    let raf = 0;
    let deadline = 0;
    let cell = 0;

    const draw = (now: number) => {
      g.clearRect(0, 0, canvas.width, canvas.height);
      const top = BAR * cell;
      const { moveMs, disabled } = latest.current;

      const left = phase.kind === 'drag' && phase.start !== null ? Math.max(0, 1 - (now - phase.start) / moveMs) : 1;
      g.fillStyle = '#0b1030';
      g.fillRect(0, 0, canvas.width, top * 0.7);
      g.fillStyle = left < 0.3 ? '#e0432f' : '#d8b45a';
      g.fillRect(0, 0, canvas.width * left, top * 0.7);

      for (let i = 0; i < CELLS; i++) {
        g.fillStyle = (rowOf(i) + colOf(i)) % 2 ? '#171f4a' : '#1e2859';
        g.fillRect(colOf(i) * cell, top + rowOf(i) * cell, cell, cell);
      }

      const orb = (i: number, x: number, y: number, alpha = 1, scale = 1) => {
        const s = cell * scale;
        g.globalAlpha = alpha;
        g.drawImage(orbSprite(boardRef.current[i].type, cell), x + (cell - s) / 2, y + (cell - s) / 2, s, s);
        const { mark, plus } = boardRef.current[i];
        if (plus) drawPlus(g, x + (cell - s) / 2, y + (cell - s) / 2, s);
        if (mark) drawMark(g, mark, x, y, cell);
        g.globalAlpha = 1;
      };

      /** 消除時的光環與星火 */
      const burst = (i: number, x: number, y: number, p: number) => {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 1 - p;
        g.strokeStyle = g.fillStyle = ORB_COLOR[boardRef.current[i].type][0];
        g.lineWidth = cell * 0.05 * (1 - p);
        g.beginPath();
        g.arc(x, y, cell * (0.3 + 0.45 * p), 0, Math.PI * 2);
        g.stroke();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + i;
          g.beginPath();
          g.arc(x + Math.cos(a) * cell * (0.2 + 0.7 * p), y + Math.sin(a) * cell * (0.2 + 0.7 * p), cell * 0.06 * (1 - p), 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      };

      g.save();
      g.beginPath();
      g.rect(0, top, canvas.width, cell * ROWS);
      g.clip();
      const idleAlpha = disabled && phase.kind === 'idle' ? 0.55 : 1;
      const cleared = new Set<number>();
      let fading: number[] = [];
      let fade = 0;
      if (phase.kind === 'clear') {
        const { groups } = phase.steps[phase.step];
        for (let k = 0; k < phase.group; k++) groups[k].cells.forEach((c) => cleared.add(c));
        fading = groups[phase.group].cells;
        fade = Math.min(1, (now - phase.t0) / CLEAR_MS);
      }
      for (let i = 0; i < CELLS; i++) {
        if (cleared.has(i)) continue;
        const x = colOf(i) * cell;
        let y = top + rowOf(i) * cell;
        if (fading.includes(i)) {
          orb(i, x, y, 1 - fade, 1 + fade * 0.25);
          burst(i, x + cell / 2, y + cell / 2, fade);
          continue;
        }
        if (phase.kind === 'fall') {
          const p = Math.min(1, (now - phase.t0) / FALL_MS);
          const from = phase.steps[phase.step].fallFrom[i];
          y -= (rowOf(i) - from) * cell * (1 - p * p);
        }
        orb(i, x, y, phase.kind === 'drag' && phase.at === i ? 0.25 : idleAlpha);
      }
      for (const i of latest.current.veil ?? []) {
        const x = colOf(i) * cell;
        const y = top + rowOf(i) * cell;
        g.fillStyle = '#05060f';
        g.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        g.fillStyle = '#4a4f7a';
        g.font = `${cell * 0.4}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', x + cell / 2, y + cell / 2);
      }
      g.restore();
      if (phase.kind === 'drag') orb(phase.at, phase.x - cell / 2, phase.y - cell / 2, 0.95, 1.15);
    };

    const beginStep = (steps: ResolveStep[], step: number, now: number) => {
      if (step >= steps.length) {
        phase = { kind: 'idle' };
        latest.current.onSettled();
        return;
      }
      phase = { kind: 'clear', steps, step, group: 0, t0: now };
      latest.current.onCombo(++combo);
    };

    const release = () => {
      if (phase.kind !== 'drag') return;
      window.clearTimeout(deadline);
      const moved = phase.start !== null;
      phase = { kind: 'idle' };
      if (moved) {
        combo = 0;
        const steps = latest.current.onRelease(boardRef.current);
        if (steps) beginStep(steps, 0, performance.now());
      }
      wake();
    };

    const tick = (now: number) => {
      raf = 0;
      if (phase.kind === 'clear' && now - phase.t0 >= CLEAR_MS) {
        const { steps, step, group } = phase;
        if (group + 1 < steps[step].groups.length) {
          phase = { ...phase, group: group + 1, t0: now };
          latest.current.onCombo(++combo);
        } else {
          boardRef.current = steps[step].board;
          phase = { kind: 'fall', steps, step, t0: now };
        }
      } else if (phase.kind === 'fall' && now - phase.t0 >= FALL_MS) {
        beginStep(phase.steps, phase.step + 1, now);
      }
      draw(now);
      if (phase.kind !== 'idle') wake();
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    const locate = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const k = canvas.width / box.width;
      const top = BAR * cell;
      const x = Math.min(canvas.width - 1, Math.max(0, (e.clientX - box.left) * k));
      const y = Math.min(canvas.height - 1, Math.max(top, (e.clientY - box.top) * k));
      return { x, y };
    };
    const cellAt = (x: number, y: number) => {
      const c = Math.min(COLS - 1, Math.floor(x / cell));
      const r = Math.min(ROWS - 1, Math.floor((y - BAR * cell) / cell));
      return r * COLS + c;
    };

    const down = (e: PointerEvent) => {
      if (phase.kind !== 'idle' || latest.current.disabled || e.button !== 0) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const { x, y } = locate(e);
      if (boardRef.current[cellAt(x, y)].mark === 'lock') return;
      phase = { kind: 'drag', pointer: e.pointerId, at: cellAt(x, y), x, y, start: null };
      wake();
    };
    const move = (e: PointerEvent) => {
      if (phase.kind !== 'drag' || e.pointerId !== phase.pointer) return;
      const { x, y } = locate(e);
      const { x: x0, y: y0 } = phase;
      // 快速滑動時補上中間經過的格子；避開格角，斜轉才不會誤觸
      const n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / (cell * 0.15)));
      for (let i = 1; i <= n; i++) {
        const px = x0 + ((x - x0) * i) / n;
        const py = y0 + ((y - y0) * i) / n;
        const to = cellAt(px, py);
        if (to === phase.at || boardRef.current[to].mark === 'lock') continue;
        const dx = px - (colOf(to) + 0.5) * cell;
        const dy = py - (rowOf(to) + 0.5 + BAR) * cell;
        if (Math.hypot(dx, dy) > cell * 0.52) continue;
        boardRef.current = swap(boardRef.current, phase.at, to);
        phase.at = to;
        if (phase.start === null) {
          phase.start = performance.now();
          deadline = window.setTimeout(release, latest.current.moveMs);
        }
      }
      phase.x = x;
      phase.y = y;
    };
    const up = (e: PointerEvent) => {
      if (phase.kind === 'drag' && e.pointerId === phase.pointer) release();
    };

    const resize = () => {
      const width = canvas.clientWidth * (window.devicePixelRatio || 1);
      if (!width) return;
      cell = Math.floor(width / COLS);
      canvas.width = cell * COLS;
      canvas.height = Math.round(cell * (ROWS + BAR));
      draw(performance.now());
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(deadline);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="board"
      style={{ aspectRatio: `${COLS} / ${ROWS + BAR}` }}
      aria-label="轉珠盤面"
    />
  );
}
