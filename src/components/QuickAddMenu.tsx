import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_META, NODE_DEFINITIONS, PORT_TYPE_META } from '../data/nodeRegistry';

interface QuickAddMenuProps {
  screenX: number;
  screenY: number;
  onSelect: (nodeType: string) => void;
  onClose: () => void;
}

export function QuickAddMenu({
  screenX,
  screenY,
  onSelect,
  onClose,
}: QuickAddMenuProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NODE_DEFINITIONS;
    return NODE_DEFINITIONS.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        CATEGORY_META[d.category].label.toLowerCase().includes(q)
    );
  }, [query]);

  // Keep menu comfortably inside viewport bounds
  const clampedX = Math.max(16, Math.min(screenX, window.innerWidth - 310));
  const clampedY = Math.max(68, Math.min(screenY, window.innerHeight - 360));

  return (
    <div
      role="dialog"
      aria-label="快捷添加节点"
      style={{ left: clampedX, top: clampedY }}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed w-72 rounded-xl bg-[#161A24] border border-[#2C3447] shadow-2xl shadow-black/65 z-50 overflow-hidden"
    >
      <div className="p-2.5 border-b border-[#232939] flex items-center gap-2">
        <Search className="w-3.5 h-3.5 text-[#788296] shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              onSelect(results[0].type);
            }
          }}
          placeholder="搜索并插入节点卡片..."
          aria-label="搜索快捷节点"
          className="w-full bg-transparent text-xs text-[#F1F5F9] placeholder:text-[#667084] focus:outline-none"
        />
      </div>

      <div className="max-h-64 overflow-y-auto py-1">
        {results.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-[#6E788C]">
            无匹配节点卡片
          </div>
        ) : (
          results.map((def) => {
            const port = def.outputs[0]?.type ?? def.inputs[0]?.type ?? 'ANY';
            return (
              <button
                key={def.type}
                type="button"
                onClick={() => onSelect(def.type)}
                className="w-full px-3 py-2 text-left hover:bg-[#202636] transition-colors flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#EDF1F7] truncate">
                    {def.title}
                  </div>
                  <div className="text-[10.5px] text-[#788296] truncate">
                    {CATEGORY_META[def.category].label}
                  </div>
                </div>
                <span
                  className="font-mono-tabular text-[10px] shrink-0"
                  style={{ color: PORT_TYPE_META[port].color }}
                >
                  {PORT_TYPE_META[port].shortLabel}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
