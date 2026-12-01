import { Loader2, Play } from 'lucide-react';
import { WORKFLOW_PRESETS } from '../data/presets';

interface TopBarProps {
  activePresetId: string;
  isExecuting: boolean;
  onSelectPreset: (presetId: string) => void;
  onCreateEmpty: () => void;
  onRunWorkflow: () => void;
}

export function TopBar({
  activePresetId,
  isExecuting,
  onSelectPreset,
  onCreateEmpty,
  onRunWorkflow,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 bg-[#13161E] border-b border-[#232836] px-5 flex items-center justify-between gap-8 z-30">
      {/* Zone 1: Single-line Brand Wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectPreset(WORKFLOW_PRESETS[0].id);
        }}
        className="font-display text-[17px] font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
      >
        FlowDeck 织流
      </a>

      {/* Zone 2: Concise Single-line Preset Navigation */}
      <nav
        aria-label="工作流模板切换"
        className="flex items-center gap-6 overflow-x-auto no-scrollbar"
      >
        {WORKFLOW_PRESETS.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-sky-300 ${
                isActive
                  ? 'text-[#F8FAFC]'
                  : 'text-[#8C96AA] hover:text-[#D5DCE8]'
              }`}
            >
              {preset.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-400"
                />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onCreateEmpty}
          aria-current={activePresetId === 'empty' ? 'page' : undefined}
          className={`relative py-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-sky-300 ${
            activePresetId === 'empty'
              ? 'text-[#F8FAFC]'
              : 'text-[#8C96AA] hover:text-[#D5DCE8]'
          }`}
        >
          空白画布
          {activePresetId === 'empty' && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-400"
            />
          )}
        </button>
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onRunWorkflow}
          disabled={isExecuting}
          className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold rounded-lg bg-sky-400 text-[#0B0E14] hover:bg-sky-300 active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#13161E]"
        >
          {isExecuting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>执行中...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>运行编排</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
