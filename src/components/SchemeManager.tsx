import React, { useState, useRef, useCallback } from 'react';
import {
  Download, Upload, Save, Trash2, Play, AlertCircle,
  CheckCircle2, XCircle, FileJson,
} from 'lucide-react';
import { usePaletteStore, ROLE_ORDER, PaletteScheme } from '@/store/usePaletteStore';
import {
  buildExportData, downloadJson, parseImportJson, findConflicts,
} from '@/utils/schemeIO';
import type { ImportParseResult, ExportedScheme } from '@/utils/schemeIO';
import ConflictDialog, { ConflictPair } from '@/components/ConflictDialog';

const ColorBar: React.FC<{ colors: PaletteScheme['colors'] }> = ({ colors }) => (
  <div className="flex h-6 rounded-md overflow-hidden border border-canvas-200">
    {ROLE_ORDER.map((role) => (
      <div key={role} className="flex-1" style={{ backgroundColor: colors[role] }} />
    ))}
  </div>
);

const SchemeManager: React.FC = () => {
  const {
    colors, schemes, saveScheme, deleteScheme, loadScheme, mergeSchemes,
  } = usePaletteStore();

  const [saveName, setSaveName] = useState('');
  const [importResult, setImportResult] = useState<ImportParseResult | null>(null);
  const [pendingImport, setPendingImport] = useState<ExportedScheme[] | null>(null);
  const [conflictPairs, setConflictPairs] = useState<ConflictPair[] | null>(null);
  const [showSaveInput, setShowSaveInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    const trimmed = saveName.trim();
    if (!trimmed) return;
    saveScheme(trimmed);
    setSaveName('');
    setShowSaveInput(false);
  };

  const handleExportAll = () => {
    const exportSchemes = schemes.length > 0
      ? schemes
      : [{
          name: '当前配色',
          timestamp: new Date().toISOString(),
          colors: { ...colors },
        }];
    const data = buildExportData(exportSchemes);
    downloadJson(data);
  };

  const handleExportCurrent = () => {
    const data = buildExportData([{
      name: '当前配色',
      timestamp: new Date().toISOString(),
      colors: { ...colors },
    }]);
    downloadJson(data);
  };

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setImportResult(null);
    setPendingImport(null);
    setConflictPairs(null);

    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const raw = evt.target?.result;
        if (typeof raw !== 'string') {
          setImportResult({
            valid: [],
            errors: [{ index: -1, name: null, reason: '文件内容无法读取' }],
          });
          return;
        }
        const result = parseImportJson(raw);

        if (result.valid.length === 0) {
          setImportResult(result);
          return;
        }

        const conflicts = findConflicts(result.valid, schemes);
        if (conflicts.length > 0) {
          const localMap = new Map(schemes.map((s) => [s.name, s]));
          const pairs: ConflictPair[] = conflicts.map((incoming) => {
            const existing = localMap.get(incoming.name)!;
            return {
              incoming: incoming as PaletteScheme,
              existing,
            };
          });
          setPendingImport(result.valid);
          setConflictPairs(pairs);
          if (result.errors.length > 0) {
            setImportResult({ valid: [], errors: result.errors });
          }
        } else {
          mergeSchemes(result.valid, []);
          setImportResult(result);
        }
      } catch {
        setImportResult({
          valid: [],
          errors: [{ index: -1, name: null, reason: '文件读取过程中发生未知错误，本地数据未受影响' }],
        });
      }
    };

    reader.onerror = () => {
      setImportResult({
        valid: [],
        errors: [{ index: -1, name: null, reason: '文件读取失败，本地数据未受影响' }],
      });
    };

    reader.readAsText(file);
    e.target.value = '';
  }, [schemes, mergeSchemes]);

  const handleConflictResolve = (overwriteNames: string[]) => {
    if (pendingImport) {
      mergeSchemes(pendingImport, overwriteNames);
      setImportResult({
        valid: pendingImport,
        errors: [],
      });
    }
    setPendingImport(null);
    setConflictPairs(null);
  };

  const handleConflictCancel = () => {
    setPendingImport(null);
    setConflictPairs(null);
    setImportResult(null);
  };

  const triggerImport = () => fileInputRef.current?.click();

  return (
    <>
      {conflictPairs && (
        <ConflictDialog
          conflicts={conflictPairs}
          onResolve={handleConflictResolve}
          onCancel={handleConflictCancel}
        />
      )}

      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowSaveInput(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 hover:-translate-y-0.5 hover:shadow-soft transition-all"
          >
            <Save size={14} /> 保存当前
          </button>
          <button
            onClick={handleExportCurrent}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white text-stone-700 border border-canvas-200 hover:border-brand-300 hover:-translate-y-0.5 hover:shadow-soft transition-all"
          >
            <Download size={14} /> 导出当前
          </button>
          {schemes.length > 0 && (
            <button
              onClick={handleExportAll}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white text-stone-700 border border-canvas-200 hover:border-brand-300 hover:-translate-y-0.5 hover:shadow-soft transition-all"
            >
              <FileJson size={14} /> 导出全部 ({schemes.length})
            </button>
          )}
          <button
            onClick={triggerImport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-accent-50 text-accent-700 border border-accent-200 hover:bg-accent-100 hover:-translate-y-0.5 hover:shadow-soft transition-all"
          >
            <Upload size={14} /> 导入方案
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {showSaveInput && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-brand-50/50 border border-brand-200">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setShowSaveInput(false); }}
              placeholder="输入方案名称"
              autoFocus
              className="flex-1 bg-white border border-canvas-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-brand-400 transition-colors"
            />
            <button
              onClick={handleSave}
              disabled={!saveName.trim()}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              保存
            </button>
            <button
              onClick={() => { setShowSaveInput(false); setSaveName(''); }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 bg-canvas-100 hover:bg-canvas-200 transition-colors"
            >
              取消
            </button>
          </div>
        )}

        {importResult && (
          <div className="space-y-2 p-3 rounded-xl bg-canvas-50 border border-canvas-200">
            {importResult.errors.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-600">
                  <XCircle size={14} />
                  <span>跳过 {importResult.errors.length} 条不合规条目</span>
                </div>
                {importResult.errors.map((err, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-[11px] text-red-600 bg-red-50 rounded-lg px-2.5 py-1.5 border border-red-100"
                  >
                    <AlertCircle size={12} className="mt-0.5 shrink-0" />
                    <span>
                      {err.index > 0 ? `第 ${err.index} 条` : '文件'}
                      {err.name ? `「${err.name}」` : ''}：
                      {err.reason}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {importResult.valid.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-600">
                <CheckCircle2 size={14} />
                <span>成功导入 {importResult.valid.length} 条合规方案</span>
              </div>
            )}
          </div>
        )}

        {schemes.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                已保存方案 ({schemes.length})
              </span>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {schemes.map((scheme) => (
                <div
                  key={scheme.name}
                  className="group rounded-xl border border-canvas-200 p-3 hover:border-brand-300 hover:shadow-soft transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-stone-800 truncate max-w-[180px]">
                      {scheme.name}
                    </span>
                    <span className="text-[10px] text-stone-400 font-mono shrink-0">
                      {new Date(scheme.timestamp).toLocaleDateString('zh-CN', {
                        month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <ColorBar colors={scheme.colors} />
                  <div className="flex items-center gap-1.5 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => loadScheme(scheme.name)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 transition-colors"
                    >
                      <Play size={10} /> 应用
                    </button>
                    <button
                      onClick={() => deleteScheme(scheme.name)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={10} /> 删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-4">
            <FileJson size={24} className="mx-auto text-stone-300 mb-2" />
            <p className="text-xs text-stone-400">暂无保存的方案</p>
            <p className="text-[10px] text-stone-300 mt-1">点击「保存当前」或「导入方案」开始</p>
          </div>
        )}
      </div>
    </>
  );
};

export default SchemeManager;
