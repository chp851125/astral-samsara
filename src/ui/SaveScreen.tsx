import { useState } from 'react';
import { decodeSave, encodeSave } from '../core/codec';
import { MODE_LABEL, SLOT_COUNT, type SaveData } from '../core/save';
import { Dialog } from './CardDialog';
import { Page } from './Page';
import { readSlot } from './storage';

interface Props {
  onBack: () => void;
  onLoad: (slot: number, save: SaveData) => void;
  onNew: (slot: number) => void;
}
type Modal =
  | { kind: 'restart'; slot: number }
  | { kind: 'export'; slot: number; code: string }
  | { kind: 'import'; slot: number; filled: boolean };

export function SaveScreen({ onBack, onLoad, onNew }: Props) {
  const [slots] = useState(() => Array.from({ length: SLOT_COUNT }, (_, i) => readSlot(i)));
  const [modal, setModal] = useState<Modal | null>(null);
  const close = () => setModal(null);

  return (
    <Page title="存檔" onBack={onBack}>
      {slots.map((s, i) => (
        <section className="slot" key={i}>
          <h3>存檔 {i + 1}</h3>
          {s === null && <p className="muted">空白</p>}
          {s === 'broken' && <p className="hurt">存檔無法讀取，可匯入備份或重新開始</p>}
          {s !== null && s !== 'broken' && (
            <p className="muted">
              {MODE_LABEL[s.mode]}　角色 {Object.keys(s.owned).length}　星魂 {s.souls}
              <br />
              {new Date(s.updatedAt).toLocaleString('zh-TW')}
            </p>
          )}
          <div className="row">
            {s !== null && s !== 'broken' && (
              <button className="btn" onClick={() => onLoad(i, s)}>
                繼續
              </button>
            )}
            <button className="btn" onClick={() => (s === null ? onNew(i) : setModal({ kind: 'restart', slot: i }))}>
              {s === null ? '新遊戲' : '重新開始'}
            </button>
            {s !== null && s !== 'broken' && (
              <button
                className="btn ghost"
                onClick={async () => setModal({ kind: 'export', slot: i, code: await encodeSave(s) })}
              >
                匯出
              </button>
            )}
            <button className="btn ghost" onClick={() => setModal({ kind: 'import', slot: i, filled: s !== null })}>
              匯入
            </button>
          </div>
        </section>
      ))}

      {modal?.kind === 'restart' && (
        <Dialog onClose={close}>
          <h2>重新開始？</h2>
          <p>完成開局設定後，存檔 {modal.slot + 1} 的進度會被覆蓋，無法復原。</p>
          <button className="btn" onClick={() => onNew(modal.slot)}>
            確定重新開始
          </button>
          <button className="btn ghost" onClick={close}>
            取消
          </button>
        </Dialog>
      )}
      {modal?.kind === 'export' && <ExportDialog code={modal.code} slot={modal.slot} onClose={close} />}
      {modal?.kind === 'import' && (
        <ImportDialog slot={modal.slot} filled={modal.filled} onClose={close} onDone={(save) => onLoad(modal.slot, save)} />
      )}
    </Page>
  );
}

function ExportDialog({ code, slot, onClose }: { code: string; slot: number; onClose: () => void }) {
  const [note, setNote] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setNote('已複製');
    } catch {
      setNote('無法自動複製，請長按文字手動複製');
    }
  };
  return (
    <Dialog onClose={onClose}>
      <h2>匯出存檔 {slot + 1}</h2>
      <textarea className="code" readOnly value={code} rows={7} onFocus={(e) => e.target.select()} aria-label="存檔代碼" />
      <p aria-live="polite">{note || '請保存這段代碼，可在其他裝置匯入。'}</p>
      <button className="btn" onClick={copy}>
        複製
      </button>
      <button className="btn ghost" onClick={onClose}>
        關閉
      </button>
    </Dialog>
  );
}

interface ImportProps {
  slot: number;
  filled: boolean;
  onClose: () => void;
  onDone: (save: SaveData) => void;
}

function ImportDialog({ slot, filled, onClose, onDone }: ImportProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = async () => {
    try {
      onDone(await decodeSave(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : '匯入失敗');
    }
  };
  return (
    <Dialog onClose={onClose}>
      <h2>匯入到存檔 {slot + 1}</h2>
      {filled && <p>匯入成功後會覆蓋此格目前的進度。</p>}
      <textarea
        className="code"
        rows={7}
        value={text}
        placeholder="貼上存檔代碼"
        aria-label="存檔代碼"
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
      />
      {error && (
        <p className="hurt" role="alert">
          {error}，原存檔未變更。
        </p>
      )}
      <button className="btn" disabled={!text.trim()} onClick={submit}>
        {filled ? '確定匯入並覆蓋' : '匯入'}
      </button>
      <button className="btn ghost" onClick={onClose}>
        取消
      </button>
    </Dialog>
  );
}
