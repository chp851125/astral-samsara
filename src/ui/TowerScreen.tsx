import { useState } from 'react';
import { teamHp } from '../core/battle';
import { endRun, floorReward, startRun, winFloor } from '../core/progress';
import { battleTeam, toFighters, type SaveData, type TowerRun } from '../core/save';
import { SERIES, type Series } from '../core/skills';
import { towerWave } from '../core/stages';
import { TOWER_FLOORS, TOWER_LABEL } from '../data/enemies';
import { BattleView } from './BattleView';
import { Dialog } from './CardDialog';
import { NeedTeam } from './NeedTeam';
import { BattlePage, Page } from './Page';

interface Props {
  save: SaveData;
  onSave: (save: SaveData) => void;
  onBack: () => void;
  onTeam: () => void;
}

export function TowerScreen({ save, onSave, onBack, onTeam }: Props) {
  const [playing, setPlaying] = useState<Series | null>(null);
  const [giveUp, setGiveUp] = useState<Series | null>(null);
  const [needTeam, setNeedTeam] = useState(false);

  if (needTeam) return <NeedTeam title="塔" onBack={() => setNeedTeam(false)} onTeam={onTeam} />;
  if (playing) return <TowerBattle save={save} onSave={onSave} tower={playing} onExit={() => setPlaying(null)} />;

  const enter = (tower: Series) => {
    if (!save.towers[tower].run) {
      if (!battleTeam(save)) return setNeedTeam(true);
      onSave(startRun(save, tower)!);
    }
    setPlaying(tower);
  };
  return (
    <Page title="塔" onBack={onBack}>
      <p className="muted">血量與 CD 會帶到下一層，每層結束自動存檔；敗北回到第 1 層。挑戰途中隊伍固定。</p>
      {SERIES.map((t) => {
        const { best, run } = save.towers[t];
        return (
          <section className="slot" key={t}>
            <h3>{TOWER_LABEL[t]}</h3>
            <p className="muted">
              共 {TOWER_FLOORS[t]} 層　最高 {best} 層
              {run && (
                <>
                  <br />
                  進行中：第 {run.floor} 層　生命 {run.hp} / {teamHp(toFighters(run.team))}
                </>
              )}
            </p>
            <div className="row">
              <button className="btn" onClick={() => enter(t)}>
                {run ? `繼續第 ${run.floor} 層` : '從第 1 層開始'}
              </button>
              {run && (
                <button className="btn ghost" onClick={() => setGiveUp(t)}>
                  放棄
                </button>
              )}
            </div>
          </section>
        );
      })}
      {giveUp && (
        <Dialog onClose={() => setGiveUp(null)}>
          <h2>放棄挑戰？</h2>
          <p>{TOWER_LABEL[giveUp]}會回到第 1 層，最高紀錄保留。</p>
          <button
            className="btn"
            onClick={() => {
              onSave(endRun(save, giveUp));
              setGiveUp(null);
            }}
          >
            確定放棄
          </button>
          <button className="btn ghost" onClick={() => setGiveUp(null)}>
            取消
          </button>
        </Dialog>
      )}
    </Page>
  );
}

interface BattleProps {
  save: SaveData;
  onSave: (save: SaveData) => void;
  tower: Series;
  onExit: () => void;
}

function TowerBattle({ save, onSave, tower, onExit }: BattleProps) {
  const [run, setRun] = useState<TowerRun>(save.towers[tower].run!);
  const [reward, setReward] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const goOn = (next: TowerRun) => {
    setRun(next);
    setAttempt(attempt + 1);
  };
  return (
    <BattlePage
      title={`${TOWER_LABEL[tower]}　第 ${run.floor} 層`}
      scene={tower}
      warning="會回到第 1 層，最高紀錄保留。只想休息的話，直接關閉網頁即可，下次從這一層繼續。"
      onGiveUp={() => {
        onSave(endRun(save, tower));
        onExit();
      }}
    >
      {run.floor > 1 && attempt > 0 && (
        <p className="floor-clear" key={`clear-${attempt}`} role="status">
          第 {run.floor - 1} 層突破{reward > 0 && `　✦ +${reward}`}
        </p>
      )}
      <BattleView
        key={attempt}
        team={toFighters(run.team)}
        waves={[towerWave(tower, run.floor)]}
        carry={{ hp: run.hp, cooldowns: run.cooldowns }}
        reward={reward}
        onWin={(end) => {
          setReward(floorReward(save, tower, run.floor));
          const after = winFloor(save, tower, end);
          onSave(after);
          const upper = after.towers[tower].run;
          if (upper) goOn(upper);
        }}
        onLose={() => onSave(endRun(save, tower))}
        next={{ label: '登頂！返回', go: onExit }}
        onRestart={() => {
          const again = startRun(save, tower);
          if (!again) return onExit();
          onSave(again);
          goOn(again.towers[tower].run!);
        }}
        onExit={onExit}
      />
    </BattlePage>
  );
}
