import { ChevronDown, ChevronRight, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORY_META, NODE_DEFINITIONS, PORT_TYPE_META } from '../data/nodeRegistry';
import type { NodeCategory, NodeDefinition } from '../types/workflow';

interface NodeLibrarySidebarProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  onAddNode: (nodeType: string) => void;
}

export function NodeLibrarySidebar({
  isOpen,
  onToggleOpen,
  onAddNode,
}: NodeLibrarySidebarProps) {
  const [query, setQuery] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const groupedDefinitions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = normalized
      ? NODE_DEFINITIONS.filter(
          (def) =>
            def.title.toLowerCase().includes(normalized) ||
            def.description.toLowerCase().includes(normalized) ||
            def.type.toLowerCase().includes(normalized)
        )
      : NODE_DEFINITIONS;

    const groups: Array<{ category: NodeCategory; items: NodeDefinition[] }> = [];
    const categoryOrder = (Object.keys(CATEGORY_META) as NodeCategory[]).sort(
      (a, b) => CATEGORY_META[a].order - CATEGORY_META[b].order
    );

    for (const cat of categoryOrder) {
      const items = filtered.filter((d) => d.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [query]);

  const toggleCategory = (cat: NodeCategory) => {
    setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  if (!isOpen) {
    return (
      <aside className="w-11 shrink-0 bg-[#13161E] border-r border-[#232836] flex flex-col items-center py-3 z-20">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="展开节点组件库"
          title="展开节点组件库"
          className="w-8 h-8 rounded-md flex items-center justify-center text-[#9AA4B8] hover:text-[#F1F5F9] hover:bg-[#1E2330] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="节点组件库"
      className="w-64 shrink-0 bg-[#13161E] border-r border-[#232836] flex flex-col h-full select-none z-20"
    >
      <div className="px-4 pt-4 pb-3 border-b border-[#202533]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[13px] font-semibold text-[#E6E9F0]">节点组件库</h2>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label="收起节点组件库"
            className="text-xs text-[#7E889C] hover:text-[#E6E9F0] transition-colors px-1.5 py-0.5 rounded hover:bg-[#1E2330] cursor-pointer"
          >
            收起
          </button>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[#6D778B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索卡片名称或功能..."
            aria-label="搜索节点卡片"
            className="w-full h-8 pl-8 pr-7 text-xs bg-[#0E1016] border border-[#252B3B] rounded-md text-[#E6E9F0] placeholder:text-[#5F687B] focus:outline-none focus:border-sky-400/70 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="清除搜索"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7E889C] hover:text-[#E6E9F0] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <p className="mt-2 text-[11px] text-[#6D778B]">
          拖拽卡片到画布，或点击添加到视图中心
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {groupedDefinitions.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#7E889C]">
            未找到匹配的节点卡片
          </div>
        ) : (
          groupedDefinitions.map(({ category, items }) => {
            const meta = CATEGORY_META[category];
            const isCollapsed = !!collapsedCategories[category] && !query.trim();

            return (
              <section key={category} aria-label={meta.label}>
                <button
                  type="button"
                  onClick={() => toggleCategory(category)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-center justify-between px-1.5 py-1.5 text-left text-xs font-medium text-[#9AA4B8] hover:text-[#E6E9F0] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-[#646F84]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#646F84]" />
                    )}
                    <span>{meta.label}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#646F84]">
                    {items.length}
                  </span>
                </button>

                {!isCollapsed && (
                  <div className="mt-1 space-y-1">
                    {items.map((def) => {
                      const primaryPort = def.outputs[0]?.type ?? def.inputs[0]?.type ?? 'ANY';
                      const portColor = PORT_TYPE_META[primaryPort].color;
                      return (
                        <div
                          key={def.type}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/x-flowdeck-node', def.type);
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          className="group rounded-lg bg-[#171B25] hover:bg-[#1D2230] border border-[#232938] hover:border-[#323A4E] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => onAddNode(def.type)}
                            aria-label={`添加 ${def.title}`}
                            className="w-full text-left px-3 py-2.5 flex items-start justify-between gap-2 cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 rounded-lg"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: portColor }}
                                />
                                <span className="text-[12.5px] font-medium text-[#E6E9F0] truncate">
                                  {def.title}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#788296] tabular-nums">
                                <span>{def.inputs.length} 入</span>
                                <span aria-hidden="true">·</span>
                                <span>{def.outputs.length} 出</span>
                                <span aria-hidden="true">·</span>
                                <span>{PORT_TYPE_META[primaryPort].label}</span>
                              </div>
                            </div>
                            <Plus
                              className="w-3.5 h-3.5 mt-0.5 text-[#5F687B] group-hover:text-sky-400 transition-colors shrink-0"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </aside>
  );
}
