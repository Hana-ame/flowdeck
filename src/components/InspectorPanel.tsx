import { Link2Off, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  CATEGORY_META,
  NODE_DEFINITION_MAP,
  PORT_TYPE_META,
} from '../data/nodeRegistry';
import type {
  NodeExecutionResult,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
} from '../types/workflow';

interface InspectorPanelProps {
  graph: WorkflowGraph;
  selectedNode: WorkflowNode | null;
  executionMap: Record<string, NodeExecutionResult>;
  lastRunMs: number | null;
  onUpdateNodeLabel: (nodeId: string, label: string) => void;
  onUpdateParam: (
    nodeId: string,
    key: string,
    value: string | number | boolean
  ) => void;
  onResetNodeParams: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onSelectNode: (nodeId: string) => void;
}

export function InspectorPanel({
  graph,
  selectedNode,
  executionMap,
  lastRunMs,
  onUpdateNodeLabel,
  onUpdateParam,
  onResetNodeParams,
  onDeleteEdge,
  onDeleteNode,
  onSelectNode,
}: InspectorPanelProps) {
  if (!selectedNode) {
    const completedCount = Object.values(executionMap).filter(
      (r) => r.status === 'completed'
    ).length;

    return (
      <aside
        aria-label="属性与工作流概览"
        className="w-72 shrink-0 bg-[#13161E] border-l border-[#232836] flex flex-col h-full overflow-y-auto z-20"
      >
        <div className="px-4 py-4 border-b border-[#202533]">
          <div className="flex items-center gap-2 text-[#E6E9F0]">
            <SlidersHorizontal className="w-4 h-4 text-[#8892A6]" aria-hidden="true" />
            <h2 className="text-[13px] font-semibold">工作流属性</h2>
          </div>
          <p className="mt-1.5 text-xs text-[#7E889C] leading-relaxed">
            点击画布上的任意卡片，即可调节完整参数、管理端口连线与查看执行结果。
          </p>
        </div>

        <div className="p-4 space-y-5">
          <div>
            <h3 className="text-xs font-medium text-[#9AA4B8] mb-2.5">当前编排统计</h3>
            <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs border-t border-[#202533] pt-3">
              <div>
                <dt className="text-[#6F798E]">节点卡片</dt>
                <dd className="mt-0.5 text-base font-semibold font-mono-tabular text-[#F1F5F9]">
                  {graph.nodes.length}
                </dd>
              </div>
              <div>
                <dt className="text-[#6F798E]">数据连线</dt>
                <dd className="mt-0.5 text-base font-semibold font-mono-tabular text-[#F1F5F9]">
                  {graph.edges.length}
                </dd>
              </div>
              <div>
                <dt className="text-[#6F798E]">已完成节点</dt>
                <dd className="mt-0.5 text-base font-semibold font-mono-tabular text-emerald-400">
                  {completedCount}
                </dd>
              </div>
              <div>
                <dt className="text-[#6F798E]">最近耗时</dt>
                <dd className="mt-0.5 text-base font-semibold font-mono-tabular text-[#F1F5F9]">
                  {lastRunMs !== null ? `${lastRunMs} ms` : '—'}
                </dd>
              </div>
            </dl>
          </div>

          {graph.nodes.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-[#9AA4B8] mb-2">节点快速定位</h3>
              <ul className="space-y-1">
                {graph.nodes.map((node) => {
                  const def = NODE_DEFINITION_MAP[node.type];
                  const accent = def ? CATEGORY_META[def.category].accent : '#94A3B8';
                  return (
                    <li key={node.id}>
                      <button
                        type="button"
                        onClick={() => onSelectNode(node.id)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-left text-xs text-[#C5CDDC] hover:text-[#F8FAFC] hover:bg-[#1B202D] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: accent }}
                          />
                          <span className="truncate">
                            {node.label?.trim() || def?.title || node.type}
                          </span>
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-[#687287] shrink-0">
                          {Math.round(node.x)}, {Math.round(node.y)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="pt-3 border-t border-[#202533]">
            <h3 className="text-xs font-medium text-[#9AA4B8] mb-2">画布操作指南</h3>
            <ul className="space-y-1.5 text-[11.5px] text-[#7E889C]">
              <li className="flex items-center justify-between">
                <span>拖拽连线</span>
                <span className="font-mono-tabular text-[#A3AEBF]">端口拖至端口</span>
              </li>
              <li className="flex items-center justify-between">
                <span>快捷搜索节点</span>
                <span className="font-mono-tabular text-[#A3AEBF]">双击画布 / 右键</span>
              </li>
              <li className="flex items-center justify-between">
                <span>平移画布</span>
                <span className="font-mono-tabular text-[#A3AEBF]">拖拽空白区</span>
              </li>
              <li className="flex items-center justify-between">
                <span>撤销 / 重做</span>
                <span className="font-mono-tabular text-[#A3AEBF]">Ctrl+Z / Y</span>
              </li>
              <li className="flex items-center justify-between">
                <span>删除选中项</span>
                <span className="font-mono-tabular text-[#A3AEBF]">Delete</span>
              </li>
            </ul>
          </div>
        </div>
      </aside>
    );
  }

  const def = NODE_DEFINITION_MAP[selectedNode.type];
  if (!def) return null;

  const incomingEdges: WorkflowEdge[] = graph.edges.filter(
    (e) => e.targetNodeId === selectedNode.id
  );
  const outgoingEdges: WorkflowEdge[] = graph.edges.filter(
    (e) => e.sourceNodeId === selectedNode.id
  );
  const execResult = executionMap[selectedNode.id];

  const getNodeTitle = (id: string) => {
    const target = graph.nodes.find((n) => n.id === id);
    if (!target) return id;
    return target.label?.trim() || NODE_DEFINITION_MAP[target.type]?.title || target.type;
  };

  return (
    <aside
      aria-label="选中节点属性面板"
      className="w-72 shrink-0 bg-[#13161E] border-l border-[#232836] flex flex-col h-full overflow-y-auto z-20"
    >
      <div className="px-4 py-4 border-b border-[#202533]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[#7E889C]">
              {CATEGORY_META[def.category].label} · {def.type}
            </div>
            <h2 className="mt-0.5 text-[14px] font-semibold text-[#F1F5F9] truncate">
              {selectedNode.label?.trim() || def.title}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onResetNodeParams(selectedNode.id)}
              aria-label="重置参数为默认值"
              title="重置参数"
              className="p-1.5 rounded-md text-[#8892A6] hover:text-[#F1F5F9] hover:bg-[#1E2330] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteNode(selectedNode.id)}
              aria-label="删除当前节点"
              title="删除节点"
              className="p-1.5 rounded-md text-[#8892A6] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-[#8C96AA] leading-relaxed">{def.description}</p>
      </div>

      <div className="p-4 space-y-5">
        {/* Editable Display Label */}
        <div className="space-y-1.5">
          <label
            htmlFor="inspector-node-label"
            className="block text-xs font-medium text-[#9AA4B8]"
          >
            自定义卡片名称
          </label>
          <input
            id="inspector-node-label"
            type="text"
            value={selectedNode.label ?? ''}
            placeholder={def.title}
            onChange={(e) => onUpdateNodeLabel(selectedNode.id, e.target.value)}
            className="w-full h-8 px-2.5 text-xs rounded-md bg-[#0E1016] border border-[#252B3B] text-[#E6E9F0] placeholder:text-[#5F687B] focus:outline-none focus:border-sky-400/70"
          />
        </div>

        {/* All Node Parameters (including advanced inspectorOnly ones) */}
        {def.params.filter((p) => p.key !== 'customDataUrl').length > 0 && (
          <div className="space-y-3 pt-4 border-t border-[#202533]">
            <h3 className="text-xs font-medium text-[#9AA4B8]">参数配置</h3>
            {def.params
              .filter((p) => p.key !== 'customDataUrl')
              .map((param) => {
                const rawVal = selectedNode.params[param.key] ?? param.defaultValue;
                const fieldId = `insp-${selectedNode.id}-${param.key}`;

                if (param.control === 'slider') {
                  const min =
                    selectedNode.type === 'number_slider'
                      ? Number(selectedNode.params.min ?? param.min ?? 0)
                      : (param.min ?? 0);
                  const max =
                    selectedNode.type === 'number_slider'
                      ? Number(selectedNode.params.max ?? param.max ?? 100)
                      : (param.max ?? 100);
                  return (
                    <div key={param.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor={fieldId} className="text-[#A3AEBF]">
                          {param.label}
                        </label>
                        <span className="font-mono-tabular text-[#E6E9F0]">
                          {Number(rawVal)}
                          {param.unit ?? ''}
                        </span>
                      </div>
                      <input
                        id={fieldId}
                        type="range"
                        min={min}
                        max={max}
                        step={param.step ?? 1}
                        value={Number(rawVal)}
                        onChange={(e) =>
                          onUpdateParam(selectedNode.id, param.key, Number(e.target.value))
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  );
                }

                if (param.control === 'select' || param.control === 'image-preset') {
                  return (
                    <div key={param.key} className="space-y-1.5">
                      <label htmlFor={fieldId} className="block text-xs text-[#A3AEBF]">
                        {param.label}
                      </label>
                      <select
                        id={fieldId}
                        value={String(rawVal)}
                        onChange={(e) =>
                          onUpdateParam(selectedNode.id, param.key, e.target.value)
                        }
                        className="w-full h-8 px-2.5 text-xs rounded-md bg-[#0E1016] border border-[#252B3B] text-[#E6E9F0] focus:outline-none focus:border-sky-400/70 cursor-pointer"
                      >
                        {param.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (param.control === 'textarea') {
                  return (
                    <div key={param.key} className="space-y-1.5">
                      <label htmlFor={fieldId} className="block text-xs text-[#A3AEBF]">
                        {param.label}
                      </label>
                      <textarea
                        id={fieldId}
                        rows={3}
                        value={String(rawVal)}
                        onChange={(e) =>
                          onUpdateParam(selectedNode.id, param.key, e.target.value)
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-md bg-[#0E1016] border border-[#252B3B] text-[#E6E9F0] focus:outline-none focus:border-sky-400/70 resize-none"
                      />
                    </div>
                  );
                }

                if (param.control === 'color') {
                  return (
                    <div key={param.key} className="flex items-center justify-between">
                      <label htmlFor={fieldId} className="text-xs text-[#A3AEBF]">
                        {param.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={fieldId}
                          type="color"
                          value={String(rawVal)}
                          onChange={(e) =>
                            onUpdateParam(selectedNode.id, param.key, e.target.value)
                          }
                          className="w-7 h-7 rounded border border-[#2A3142] bg-transparent cursor-pointer"
                        />
                        <span className="font-mono-tabular text-xs text-[#C5CDDC]">
                          {String(rawVal).toUpperCase()}
                        </span>
                      </div>
                    </div>
                  );
                }

                if (param.control === 'number') {
                  return (
                    <div key={param.key} className="flex items-center justify-between gap-2">
                      <label htmlFor={fieldId} className="text-xs text-[#A3AEBF]">
                        {param.label}
                      </label>
                      <input
                        id={fieldId}
                        type="number"
                        value={Number(rawVal)}
                        onChange={(e) =>
                          onUpdateParam(selectedNode.id, param.key, Number(e.target.value))
                        }
                        className="w-24 h-8 px-2.5 text-xs font-mono-tabular text-right rounded-md bg-[#0E1016] border border-[#252B3B] text-[#E6E9F0] focus:outline-none focus:border-sky-400/70"
                      />
                    </div>
                  );
                }

                return (
                  <div key={param.key} className="space-y-1.5">
                    <label htmlFor={fieldId} className="block text-xs text-[#A3AEBF]">
                      {param.label}
                    </label>
                    <input
                      id={fieldId}
                      type="text"
                      value={String(rawVal)}
                      onChange={(e) =>
                        onUpdateParam(selectedNode.id, param.key, e.target.value)
                      }
                      className="w-full h-8 px-2.5 text-xs rounded-md bg-[#0E1016] border border-[#252B3B] text-[#E6E9F0] focus:outline-none focus:border-sky-400/70"
                    />
                  </div>
                );
              })}
          </div>
        )}

        {/* Active Port Connections */}
        <div className="space-y-2.5 pt-4 border-t border-[#202533]">
          <h3 className="text-xs font-medium text-[#9AA4B8]">
            连线拓扑 ({incomingEdges.length + outgoingEdges.length})
          </h3>
          {incomingEdges.length === 0 && outgoingEdges.length === 0 ? (
            <p className="text-xs text-[#687287]">当前节点尚未与其他卡片建立连线。</p>
          ) : (
            <ul className="space-y-1.5">
              {incomingEdges.map((edge) => {
                const port = def.inputs.find((p) => p.id === edge.targetPortId);
                return (
                  <li
                    key={edge.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#171B25] border border-[#232938] text-[11.5px]"
                  >
                    <div className="min-w-0 truncate text-[#C5CDDC]">
                      <span className="text-[#6F798E]">入 · </span>
                      <span>{getNodeTitle(edge.sourceNodeId)}</span>
                      <span className="text-[#6F798E]"> → {port?.label ?? edge.targetPortId}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEdge(edge.id)}
                      aria-label={`断开来自 ${getNodeTitle(edge.sourceNodeId)} 的连线`}
                      className="text-[#788296] hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                    >
                      <Link2Off className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
              {outgoingEdges.map((edge) => {
                const port = def.outputs.find((p) => p.id === edge.sourcePortId);
                return (
                  <li
                    key={edge.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#171B25] border border-[#232938] text-[11.5px]"
                  >
                    <div className="min-w-0 truncate text-[#C5CDDC]">
                      <span className="text-[#6F798E]">出 · </span>
                      <span>{port?.label ?? edge.sourcePortId}</span>
                      <span className="text-[#6F798E]"> → {getNodeTitle(edge.targetNodeId)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEdge(edge.id)}
                      aria-label={`断开连向 ${getNodeTitle(edge.targetNodeId)} 的连线`}
                      className="text-[#788296] hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                    >
                      <Link2Off className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Port Schema Legend */}
        <div className="space-y-2 pt-4 border-t border-[#202533]">
          <h3 className="text-xs font-medium text-[#9AA4B8]">端口契约与执行态</h3>
          <div className="space-y-1 text-[11.5px] text-[#8C96AA]">
            {def.inputs.map((p) => (
              <div key={`in-${p.id}`} className="flex items-center justify-between">
                <span>输入 · {p.label}</span>
                <span
                  className="font-mono-tabular text-[11px]"
                  style={{ color: PORT_TYPE_META[p.type].color }}
                >
                  {PORT_TYPE_META[p.type].label} ({PORT_TYPE_META[p.type].shortLabel})
                </span>
              </div>
            ))}
            {def.outputs.map((p) => (
              <div key={`out-${p.id}`} className="flex items-center justify-between">
                <span>输出 · {p.label}</span>
                <span
                  className="font-mono-tabular text-[11px]"
                  style={{ color: PORT_TYPE_META[p.type].color }}
                >
                  {PORT_TYPE_META[p.type].label} ({PORT_TYPE_META[p.type].shortLabel})
                </span>
              </div>
            ))}
          </div>

          {execResult && (
            <div className="pt-2 text-[11.5px] text-[#8C96AA] flex items-center justify-between font-mono-tabular">
              <span>
                状态：{execResult.status === 'completed'
                  ? '已完成'
                  : execResult.status === 'bypassed'
                    ? '已旁路'
                    : execResult.status === 'error'
                      ? '执行异常'
                      : '就绪'}
              </span>
              <span>{execResult.durationMs} ms</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
