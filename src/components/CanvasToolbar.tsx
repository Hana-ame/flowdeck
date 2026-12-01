import {
  Download,
  LayoutGrid,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import type { ChangeEvent } from 'react';
import { useRef } from 'react';

interface CanvasToolbarProps {
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  autoRun: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onAutoLayout: () => void;
  onFitView: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleAutoRun: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

export function CanvasToolbar({
  zoom,
  canUndo,
  canRedo,
  autoRun,
  onUndo,
  onRedo,
  onAutoLayout,
  onFitView,
  onZoomIn,
  onZoomOut,
  onToggleAutoRun,
  onExportJson,
  onImportJson,
}: CanvasToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
      e.target.value = '';
    }
  };

  return (
    <div
      role="toolbar"
      aria-label="画布操作工具栏"
      className="absolute bottom-4 left-4 z-20 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#151822]/95 backdrop-blur-md border border-[#282F40] shadow-lg shadow-black/40"
    >
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="撤销"
        title="撤销 (Ctrl+Z)"
        className="p-2 rounded-lg text-[#A3AEBF] hover:text-[#F1F5F9] hover:bg-[#202636] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="重做"
        title="重做 (Ctrl+Y)"
        className="p-2 rounded-lg text-[#A3AEBF] hover:text-[#F1F5F9] hover:bg-[#202636] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        <Redo2 className="w-3.5 h-3.5" />
      </button>

      <span className="w-px h-4 bg-[#262C3C] mx-1" aria-hidden="true" />

      <button
        type="button"
        onClick={onAutoLayout}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C5CDDC] hover:text-[#F8FAFC] hover:bg-[#202636] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
        <span>整理布局</span>
      </button>

      <button
        type="button"
        onClick={onFitView}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C5CDDC] hover:text-[#F8FAFC] hover:bg-[#202636] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>适配视图</span>
      </button>

      <span className="w-px h-4 bg-[#262C3C] mx-1" aria-hidden="true" />

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="缩小画布"
          title="缩小"
          className="p-1.5 rounded-lg text-[#A3AEBF] hover:text-[#F1F5F9] hover:bg-[#202636] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="w-11 text-center font-mono-tabular text-xs text-[#C5CDDC] select-none">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="放大画布"
          title="放大"
          className="p-1.5 rounded-lg text-[#A3AEBF] hover:text-[#F1F5F9] hover:bg-[#202636] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <span className="w-px h-4 bg-[#262C3C] mx-1" aria-hidden="true" />

      <button
        type="button"
        onClick={onToggleAutoRun}
        aria-pressed={autoRun}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          autoRun
            ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
            : 'text-[#8C96AA] hover:text-[#E6E9F0] hover:bg-[#202636] border border-transparent'
        }`}
      >
        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
        <span>自动执行</span>
      </button>

      <span className="w-px h-4 bg-[#262C3C] mx-1" aria-hidden="true" />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
        aria-label="导入工作流 JSON 文件"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        aria-label="导入 JSON"
        title="导入工作流 JSON"
        className="p-2 rounded-lg text-[#A3AEBF] hover:text-[#F1F5F9] hover:bg-[#202636] transition-colors cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onExportJson}
        aria-label="导出 JSON"
        title="导出工作流 JSON"
        className="p-2 rounded-lg text-[#A3AEBF] hover:text-[#F1F5F9] hover:bg-[#202636] transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
