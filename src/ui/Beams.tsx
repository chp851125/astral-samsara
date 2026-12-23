import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

/** 光束飛行時間，需與 styles.css 的 fly 一致 */
export const FLIGHT_MS = 340;
/** 隊員之間的出手間隔 */
export const SHOT_GAP_MS = 120;

export interface Shot {
  /** 起點與終點元素的選擇器 */
  from: string;
  to: string;
  color: readonly string[];
  delay: number;
}
interface Line {
  x: number;
  y: number;
  tx: number;
  ty: number;
  color: string;
  delay: number;
}

export function Beams({ shots, root }: { shots: Shot[]; root: RefObject<HTMLDivElement | null> }) {
  const [lines, setLines] = useState<Line[]>([]);
  useLayoutEffect(() => {
    // 首次掛載時外層的 ref 尚未就緒，但也還沒有光束
    if (shots.length === 0) return setLines([]);
    const box = root.current!.getBoundingClientRect();
    const center = (selector: string) => {
      const r = root.current!.querySelector(selector)!.getBoundingClientRect();
      return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
    };
    setLines(
      shots.map((s) => {
        const [x, y] = center(s.from);
        const [tx, ty] = center(s.to);
        return { x, y, tx, ty, color: s.color[1], delay: s.delay };
      }),
    );
  }, [shots, root]);

  return (
    <div className="beams" aria-hidden="true">
      {lines.map(({ x, y, tx, ty, color, delay }, i) => (
        <div key={i} style={{ '--c': color } as CSSProperties}>
          <div
            className="beam"
            style={{ left: x, top: y, width: Math.hypot(tx - x, ty - y), transform: `rotate(${Math.atan2(ty - y, tx - x)}rad)` }}
          >
            <i style={{ animationDelay: `${delay}ms` }} />
          </div>
          <div className="impact" style={{ left: tx, top: ty, animationDelay: `${delay + FLIGHT_MS}ms` }} />
        </div>
      ))}
    </div>
  );
}
