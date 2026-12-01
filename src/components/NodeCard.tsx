import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  EyeOff,
  Files,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ChangeEvent, PointerEvent } from 'react';
import { useRef, useState } from 'react';
import {
  CATEGORY_META,
  NODE_DEFINITION_MAP,
  PORT_TYPE_META,
  SAMPLE_IMAGES,
} from '../data/nodeRegistry';
import { computeColorHarmony } from '../engine/graphEngine';
import type {
  ImagePayload,
  NodeExecutionResult,
  PortType,
  WorkflowNode,
} from '../types/workflow';

interface NodeCardProps {
  node: WorkflowNode;
  isSelected: boolean;
  isExecutingNode: boolean;
  executionResult?: NodeExecutionResult;
  connectedInputs: Set<string>;
  connectedOutputs: Set<string>;
  draggingPortType?: PortType | null;
  draggingFromDirection?: 'input' | 'output' | null;
  onSelect: (nodeId: string) => void;
  onStartDragNode: (nodeId: string, e: PointerEvent<HTMLDivElement>) => void;
  onStartConnect: (
    nodeId: string,
    portId: string,
    direction: 'input' | 'output',
    portType: PortType,
    e: PointerEvent<HTMLButtonElement>
  ) => void;
  onCompleteConnect: (
    nodeId: string,
    portId: string,
    direction: 'input' | 'output'
  ) => void;
  onUpdateParam: (
    nodeId: string,
    key: string,
    value: string | number | boolean
  ) => void;
  onToggleCollapse: (nodeId: string) => void;
  onToggleBypass: (nodeId: string) => void;
  onDuplicate: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}

function isImagePayload(val: unknown): val is ImagePayload {
  return (
    typeof val === 'object' &&
    val !== null &&
    'kind' in val &&
    (val as ImagePayload).kind === 'image' &&
    typeof (val as ImagePayload).dataUrl === 'string'
  );
}

export function NodeCard({
  node,
  isSelected,
  isExecutingNode,
  executionResult,
  connectedInputs,
  connectedOutputs,
  draggingPortType,
  draggingFromDirection,
  onSelect,
  onStartDragNode,
  onStartConnect,
  onCompleteConnect,
  onUpdateParam,
  onToggleCollapse,
  onToggleBypass,
  onDuplicate,
  onDelete,
}: NodeCardProps) {
  const def = NODE_DEFINITION_MAP[node.type];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  if (!def) return null;

  const categoryAccent = CATEGORY_META[def.category].accent;
  const cardWidth = def.width ?? 252;
  const displayTitle = node.label?.trim() ? node.label : def.title;

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateParam(node.id, 'customDataUrl', reader.result);
        onUpdateParam(node.id, 'preset', 'custom');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadPreview = (payload: ImagePayload) => {
    const link = document.createElement('a');
    link.href = payload.dataUrl;
    const rawName = String(node.params.filename ?? 'flowdeck-output.png').trim();
    link.download = rawName.endsWith('.png') ? rawName : `${rawName}.png`;
    link.click();
  };

  const handleCopyInspector = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const previewImage =
    node.type === 'image_preview' && executionResult
      ? isImagePayload(executionResult.outputs.image)
        ? executionResult.outputs.image
        : null
      : null;

  const inspectorValue =
    node.type === 'data_inspector' && executionResult
      ? executionResult.outputs.preview
      : undefined;

  const formattedInspector =
    inspectorValue === undefined || inspectorValue === null
      ? '等待上游数据接入...'
      : typeof inspectorValue === 'string'
        ? inspectorValue
        : JSON.stringify(
            inspectorValue,
            null,
            node.params.format === 'compact' ? 0 : 2
          );

  const sourcePreviewUrl =
    node.type === 'image_source'
      ? node.params.preset === 'custom' && node.params.customDataUrl
        ? String(node.params.customDataUrl)
        : SAMPLE_IMAGES.find((s) => s.id === node.params.preset)?.url ?? null
      : null;

  const paletteSwatches =
    node.type === 'color_palette'
      ? computeColorHarmony(
          String(node.params.baseColor ?? '#F59E0B'),
          String(node.params.harmony ?? 'complementary')
        )
      : null;

  const visibleParams = def.params.filter((p) => !p.inspectorOnly);
  const maxPorts = Math.max(def.inputs.length, def.outputs.length);

  return (
    <article
      data-testid={`node-card-${node.id}`}
      data-node-id={node.id}
      style={{
        transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
        width: `${cardWidth}px`,
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(node.id);
      }}
      className={`absolute top-0 left-0 rounded-xl bg-[#181C26] border transition-shadow select-none ${
        isExecutingNode
          ? 'border-sky-400 shadow-[0_0_0_2px_rgba(56,189,248,0.28),0_14px_34px_rgba(0,0,0,0.55)] z-20'
          : isSelected
            ? 'border-[#546482] shadow-[0_0_0_1px_rgba(148,163,184,0.3),0_14px_32px_rgba(0,0,0,0.5)] z-10'
            : 'border-[#272D3D] hover:border-[#363F54] shadow-[0_8px_24px_rgba(0,0,0,0.38)]'
      } ${node.bypassed ? 'opacity-65' : ''}`}
    >
      {/* Draggable Card Header */}
      <div
        onPointerDown={(e) => onStartDragNode(node.id, e)}
        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-t-xl bg-[#1D2230] border-b border-[#262C3C] cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onToggleCollapse(node.id)}
            aria-label={node.collapsed ? `展开 ${displayTitle}` : `折叠 ${displayTitle}`}
            className="text-[#8892A6] hover:text-[#F1F5F9] transition-colors cursor-pointer shrink-0"
          >
            {node.collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: categoryAccent }}
          />
          <h3 className="text-[12.5px] font-semibold text-[#EDF1F7] truncate">
            {displayTitle}
          </h3>
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleBypass(node.id)}
            aria-label={node.bypassed ? `启用 ${displayTitle}` : `旁路跳过 ${displayTitle}`}
            title={node.bypassed ? '恢复执行' : '旁路跳过 (Bypass)'}
            className={`p-1 rounded transition-colors cursor-pointer ${
              node.bypassed
                ? 'text-amber-300 bg-amber-500/15'
                : 'text-[#6D778B] hover:text-[#E6E9F0] hover:bg-[#272E40]'
            }`}
          >
            <EyeOff className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(node.id)}
            aria-label={`复制 ${displayTitle}`}
            title="复制卡片 (Ctrl+D)"
            className="p-1 rounded text-[#6D778B] hover:text-[#E6E9F0] hover:bg-[#272E40] transition-colors cursor-pointer"
          >
            <Files className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(node.id)}
            aria-label={`删除 ${displayTitle}`}
            title="删除卡片 (Delete)"
            className="p-1 rounded text-[#6D778B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Ports Section (Always visible even when collapsed for clean cable anchoring) */}
      {maxPorts > 0 && (
        <div className="px-3 py-2 space-y-1.5 border-b border-[#222736]/80">
          {Array.from({ length: maxPorts }).map((_, idx) => {
            const inputPort = def.inputs[idx];
            const outputPort = def.outputs[idx];
            const inputConnected = inputPort ? connectedInputs.has(inputPort.id) : false;
            const outputConnected = outputPort ? connectedOutputs.has(outputPort.id) : false;

            const highlightInputTarget =
              inputPort &&
              draggingFromDirection === 'output' &&
              draggingPortType &&
              (draggingPortType === inputPort.type ||
                draggingPortType === 'ANY' ||
                inputPort.type === 'ANY' ||
                (draggingPortType === 'NUMBER' && inputPort.type === 'TEXT'));

            const highlightOutputTarget =
              outputPort &&
              draggingFromDirection === 'input' &&
              draggingPortType &&
              (draggingPortType === outputPort.type ||
                draggingPortType === 'ANY' ||
                outputPort.type === 'ANY' ||
                (outputPort.type === 'NUMBER' && draggingPortType === 'TEXT'));

            return (
              <div
                key={idx}
                className="relative flex items-center justify-between gap-2 min-h-[22px]"
              >
                {/* Left Input Port */}
                <div className="flex items-center gap-2 min-w-0">
                  {inputPort && (
                    <>
                      <button
                        type="button"
                        data-port-anchor={`${node.id}:in:${inputPort.id}`}
                        aria-label={`${displayTitle} 输入端口 ${inputPort.label} (${PORT_TYPE_META[inputPort.type].label})`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onStartConnect(node.id, inputPort.id, 'input', inputPort.type, e);
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          onCompleteConnect(node.id, inputPort.id, 'input');
                        }}
                        className={`-ml-[19px] w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-transform cursor-crosshair shrink-0 ${
                          highlightInputTarget ? 'scale-125 ring-2 ring-sky-300/60' : 'hover:scale-125'
                        }`}
                        style={{
                          borderColor: PORT_TYPE_META[inputPort.type].color,
                          backgroundColor: inputConnected
                            ? PORT_TYPE_META[inputPort.type].color
                            : '#141720',
                        }}
                      />
                      <span className="text-[11.5px] text-[#B7C0D1] truncate">
                        {inputPort.label}
                      </span>
                    </>
                  )}
                </div>

                {/* Right Output Port */}
                <div className="flex items-center gap-2 min-w-0 justify-end">
                  {outputPort && (
                    <>
                      <span className="text-[11.5px] text-[#B7C0D1] truncate text-right">
                        {outputPort.label}
                      </span>
                      <button
                        type="button"
                        data-port-anchor={`${node.id}:out:${outputPort.id}`}
                        aria-label={`${displayTitle} 输出端口 ${outputPort.label} (${PORT_TYPE_META[outputPort.type].label})`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onStartConnect(node.id, outputPort.id, 'output', outputPort.type, e);
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          onCompleteConnect(node.id, outputPort.id, 'output');
                        }}
                        className={`-mr-[19px] w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-transform cursor-crosshair shrink-0 ${
                          highlightOutputTarget ? 'scale-125 ring-2 ring-sky-300/60' : 'hover:scale-125'
                        }`}
                        style={{
                          borderColor: PORT_TYPE_META[outputPort.type].color,
                          backgroundColor: outputConnected
                            ? PORT_TYPE_META[outputPort.type].color
                            : '#141720',
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible Card Body: Inline Widgets & Live Previews */}
      {!node.collapsed && (
        <div
          className="px-3 py-2.5 space-y-2.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Image Source Thumbnail Preview */}
          {node.type === 'image_source' && (
            <div className="space-y-2">
              <div className="relative h-28 w-full rounded-lg overflow-hidden bg-[#10131A] border border-[#252B3B]">
                {sourcePreviewUrl ? (
                  <img
                    src={sourcePreviewUrl}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#312E81] flex items-center justify-center text-[11px] text-[#9AA4B8]">
                    程序化渐变网格
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-[11.5px] font-medium bg-[#121620] hover:bg-[#1E2434] text-[#C5CDDC] border border-[#262C3C] transition-colors cursor-pointer"
              >
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>上传本地图片</span>
              </button>
            </div>
          )}

          {/* Inline Parameter Widgets */}
          {visibleParams.map((param) => {
            const rawVal = node.params[param.key] ?? param.defaultValue;
            const inputId = `${node.id}-${param.key}`;

            // If an input port overrides this slider, note that cleanly
            const isOverriddenByWire =
              (node.type === 'color_grade' &&
                param.key === 'contrast' &&
                connectedInputs.has('contrastIn')) ||
              (node.type === 'image_blend' &&
                param.key === 'opacity' &&
                connectedInputs.has('opacityIn')) ||
              (node.type === 'text_overlay' &&
                param.key === 'fallbackTitle' &&
                connectedInputs.has('title'));

            if (param.control === 'slider') {
              const min =
                node.type === 'number_slider'
                  ? Number(node.params.min ?? param.min ?? 0)
                  : (param.min ?? 0);
              const max =
                node.type === 'number_slider'
                  ? Number(node.params.max ?? param.max ?? 100)
                  : (param.max ?? 100);
              return (
                <div key={param.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor={inputId} className="text-[#96A0B4]">
                      {param.label}
                      {isOverriddenByWire && (
                        <span className="ml-1 text-sky-400">· 已由连线驱动</span>
                      )}
                    </label>
                    <span className="font-mono-tabular text-[#E6E9F0]">
                      {Number(rawVal)}
                      {param.unit ?? ''}
                    </span>
                  </div>
                  <input
                    id={inputId}
                    type="range"
                    min={min}
                    max={max}
                    step={param.step ?? 1}
                    value={Number(rawVal)}
                    disabled={isOverriddenByWire}
                    onChange={(e) =>
                      onUpdateParam(node.id, param.key, Number(e.target.value))
                    }
                    className="w-full studio-slider disabled:opacity-40"
                  />
                </div>
              );
            }

            if (param.control === 'select' || param.control === 'image-preset') {
              return (
                <div key={param.key} className="space-y-1">
                  <label htmlFor={inputId} className="block text-[11px] text-[#96A0B4]">
                    {param.label}
                  </label>
                  <select
                    id={inputId}
                    value={String(rawVal)}
                    onChange={(e) => onUpdateParam(node.id, param.key, e.target.value)}
                    className="w-full h-7.5 px-2 text-xs rounded-md bg-[#10131A] border border-[#262C3C] text-[#E6E9F0] focus:outline-none focus:border-sky-400/70 cursor-pointer"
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
                <div key={param.key} className="space-y-1">
                  <label htmlFor={inputId} className="block text-[11px] text-[#96A0B4]">
                    {param.label}
                  </label>
                  <textarea
                    id={inputId}
                    rows={2}
                    value={String(rawVal)}
                    placeholder={param.placeholder}
                    onChange={(e) => onUpdateParam(node.id, param.key, e.target.value)}
                    className="w-full px-2 py-1.5 text-xs rounded-md bg-[#10131A] border border-[#262C3C] text-[#E6E9F0] placeholder:text-[#586173] focus:outline-none focus:border-sky-400/70 resize-none"
                  />
                </div>
              );
            }

            if (param.control === 'color') {
              return (
                <div key={param.key} className="flex items-center justify-between gap-2">
                  <label htmlFor={inputId} className="text-[11px] text-[#96A0B4]">
                    {param.label}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id={inputId}
                      type="color"
                      value={String(rawVal)}
                      onChange={(e) => onUpdateParam(node.id, param.key, e.target.value)}
                      className="w-6 h-6 rounded border border-[#2B3245] bg-transparent cursor-pointer"
                    />
                    <span className="font-mono-tabular text-[11px] text-[#C5CDDC]">
                      {String(rawVal).toUpperCase()}
                    </span>
                  </div>
                </div>
              );
            }

            if (param.control === 'number') {
              return (
                <div key={param.key} className="flex items-center justify-between gap-2">
                  <label htmlFor={inputId} className="text-[11px] text-[#96A0B4]">
                    {param.label}
                  </label>
                  <input
                    id={inputId}
                    type="number"
                    value={Number(rawVal)}
                    onChange={(e) =>
                      onUpdateParam(node.id, param.key, Number(e.target.value))
                    }
                    className="w-24 h-7 px-2 text-xs font-mono-tabular text-right rounded-md bg-[#10131A] border border-[#262C3C] text-[#E6E9F0] focus:outline-none focus:border-sky-400/70"
                  />
                </div>
              );
            }

            return (
              <div key={param.key} className="space-y-1">
                <label htmlFor={inputId} className="block text-[11px] text-[#96A0B4]">
                  {param.label}
                  {isOverriddenByWire && (
                    <span className="ml-1 text-sky-400">· 已由连线驱动</span>
                  )}
                </label>
                <input
                  id={inputId}
                  type="text"
                  value={String(rawVal)}
                  disabled={isOverriddenByWire}
                  placeholder={param.placeholder}
                  onChange={(e) => onUpdateParam(node.id, param.key, e.target.value)}
                  className="w-full h-7.5 px-2 text-xs rounded-md bg-[#10131A] border border-[#262C3C] text-[#E6E9F0] placeholder:text-[#586173] focus:outline-none focus:border-sky-400/70 disabled:opacity-45"
                />
              </div>
            );
          })}

          {/* Color Palette Swatch Strip */}
          {paletteSwatches && (
            <div className="pt-1">
              <div className="grid grid-cols-4 gap-1.5">
                {paletteSwatches.map((hex, idx) => (
                  <div key={`${hex}-${idx}`} className="space-y-1">
                    <div
                      className="h-6 rounded border border-white/10"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                    <div className="font-mono-tabular text-[9.5px] text-center text-[#8892A6]">
                      {hex}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Image Preview Output Card */}
          {node.type === 'image_preview' && (
            <div className="space-y-2">
              <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#0E1016] border border-[#262C3C] flex items-center justify-center">
                {previewImage ? (
                  <img
                    src={previewImage.dataUrl}
                    alt={previewImage.label ?? '流水线成图预览'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain bg-[#0B0D12]"
                  />
                ) : (
                  <span className="text-[11.5px] text-[#667084] px-4 text-center">
                    接入图像端口并运行编排即可预览成图
                  </span>
                )}
              </div>
              {previewImage && (
                <div className="flex items-center justify-between text-[11px] text-[#8C96AA]">
                  <span className="font-mono-tabular">
                    {previewImage.width} × {previewImage.height} px
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadPreview(previewImage)}
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    <span>下载 PNG</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Live Data Inspector Output Card */}
          {node.type === 'data_inspector' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#8C96AA]">
                <span>实时输出载荷</span>
                <button
                  type="button"
                  onClick={() => handleCopyInspector(formattedInspector)}
                  className="inline-flex items-center gap-1 text-[#A3AEBF] hover:text-[#F1F5F9] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-400">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>复制</span>
                    </>
                  )}
                </button>
              </div>
              <pre
                data-testid={`inspector-output-${node.id}`}
                className="max-h-36 overflow-auto rounded-lg bg-[#0D1017] border border-[#242A3A] p-2.5 text-[11px] leading-relaxed font-mono-tabular text-[#CBD5E1] whitespace-pre-wrap break-all"
              >
                {formattedInspector}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Subtle Footer Execution Readout */}
      {(executionResult || isExecutingNode) && (
        <div className="px-3 py-1.5 rounded-b-xl border-t border-[#222736] bg-[#141821] flex items-center justify-between text-[10.5px] text-[#788296]">
          <span>
            {isExecutingNode
              ? '正在执行'
              : executionResult?.status === 'error'
                ? `错误：${executionResult.error ?? '执行异常'}`
                : executionResult?.status === 'bypassed'
                  ? '已旁路跳过'
                  : '执行完成'}
          </span>
          {executionResult && !isExecutingNode && (
            <span className="font-mono-tabular">{executionResult.durationMs} ms</span>
          )}
        </div>
      )}
    </article>
  );
}
