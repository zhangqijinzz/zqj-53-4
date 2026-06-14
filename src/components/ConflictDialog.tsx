import React from 'react';
import { AlertTriangle, ArrowRight, Check, X } from 'lucide-react';
import type { PaletteScheme } from '@/store/usePaletteStore';
import { ROLE_ORDER } from '@/store/usePaletteStore';

export type ConflictChoice = 'overwrite' | 'keep';

export interface ConflictPair {
  incoming: PaletteScheme;
  existing: PaletteScheme;
}

interface ConflictItem {
  pair: ConflictPair;
  choice: ConflictChoice;
}

interface Props {
  conflicts: ConflictPair[];
  onResolve: (overwriteNames: string[]) => void;
  onCancel: () => void;
}

const ColorBar: React.FC<{ colors: PaletteScheme['colors'] }> = ({ colors }) => (
  <div className="flex h-5 rounded-md overflow-hidden border border-canvas-200">
    {ROLE_ORDER.map((role) => (
      <div key={role} className="flex-1" style={{ backgroundColor: colors[role] }} />
    ))}
  </div>
);

const ConflictDialog: React.FC<Props> = ({ conflicts, onResolve, onCancel }) => {
  const [items, setItems] = React.useState<ConflictItem[]>(
    conflicts.map((pair) => ({ pair, choice: 'keep' as ConflictChoice })),
  );

  const setChoice = (index: number, choice: ConflictChoice) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], choice };
      return next;
    });
  };

  const setAll = (choice: ConflictChoice) => {
    setItems((prev) => prev.map((item) => ({ ...item, choice })));
  };

  const handleResolve = () => {
    const overwriteNames = items
      .filter((item) => item.choice === 'overwrite')
      .map((item) => item.pair.incoming.name);
    onResolve(overwriteNames);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl border border-canvas-200 w-full max-w-lg mx-4 max-h-[80vh] flex flex-col">
        <div className="flex items-center gap-3 p-5 border-b border-canvas-100">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-50 border border-amber-200">
            <AlertTriangle size={20} className="text-amber-600" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-lg text-stone-800">
              导入冲突
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              以下方案与本地已有方案同名，请逐条选择处理方式
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-5 pt-4 pb-2">
          <button
            onClick={() => setAll('overwrite')}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 transition-colors"
          >
            全部覆盖
          </button>
          <button
            onClick={() => setAll('keep')}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-canvas-100 text-stone-600 border border-canvas-200 hover:bg-canvas-200 transition-colors"
          >
            全部保留
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.pair.incoming.name}
              className="rounded-xl border border-canvas-200 p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-stone-800">
                  {item.pair.incoming.name}
                </span>
              </div>

              <div className="grid grid-cols-[1fr_20px_1fr] items-center gap-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-stone-400 font-medium">导入</span>
                    <span className="text-[10px] text-stone-400 font-mono">
                      {new Date(item.pair.incoming.timestamp).toLocaleDateString('zh-CN', {
                        month: '2-digit', day: '2-digit',
                      })}
                    </span>
                  </div>
                  <ColorBar colors={item.pair.incoming.colors} />
                </div>
                <ArrowRight size={14} className="text-stone-300 mx-auto" />
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-stone-400 font-medium">本地</span>
                    <span className="text-[10px] text-stone-400 font-mono">
                      {new Date(item.pair.existing.timestamp).toLocaleDateString('zh-CN', {
                        month: '2-digit', day: '2-digit',
                      })}
                    </span>
                  </div>
                  <ColorBar colors={item.pair.existing.colors} />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setChoice(idx, 'overwrite')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    item.choice === 'overwrite'
                      ? 'bg-brand-500 text-white border-brand-500 shadow-soft'
                      : 'bg-white text-stone-600 border-canvas-200 hover:border-brand-300'
                  }`}
                >
                  <Check size={12} /> 覆盖
                </button>
                <button
                  onClick={() => setChoice(idx, 'keep')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    item.choice === 'keep'
                      ? 'bg-canvas-800 text-white border-canvas-800 shadow-soft'
                      : 'bg-white text-stone-600 border-canvas-200 hover:border-canvas-300'
                  }`}
                >
                  <X size={12} /> 保留
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 p-4 border-t border-canvas-100">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 bg-canvas-100 border border-canvas-200 hover:bg-canvas-200 transition-colors"
          >
            取消导入
          </button>
          <button
            onClick={handleResolve}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-brand-500 border border-brand-500 hover:bg-brand-600 shadow-soft transition-colors"
          >
            确认导入
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConflictDialog;
