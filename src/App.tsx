import { AlertCircle, CheckCircle2, Layers, Plus, Sparkles } from 'lucide-react';
import type { DragEvent, MouseEvent, PointerEvent, WheelEvent } from 'react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CanvasToolbar } from './components/CanvasToolbar';
import { ConnectionsLayer } from './components/ConnectionsLayer';
import { InspectorPanel } from './components/InspectorPanel';
import { Minimap } from './components/Minimap';
import { NodeCard } from './components/NodeCard';
import { NodeLibrarySidebar } from './components/NodeLibrarySidebar';
import { QuickAddMenu } from './components/QuickAddMenu';
import { TopBar } from './components/TopBar';
import {
  getDefaultParamsForNode,
  NODE_DEFINITION_MAP,
} from './data/nodeRegistry';
import { cloneGraph, createEmptyGraph, WORKFLOW_PRESETS } from './data/presets';
import { executeWorkflowLive } from './engine/canvasProcessor';
import {
  canConnectPorts,
  computeAutoLayout,
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from './engine/graphEngine';
import type {
  ConnectionDraft,
  NodeExecutionResult,
  PortAnchorMap,
  PortType,
  ViewportState,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
} from './types/workflow';

const STORAGE_KEY = 'flowdeck.workflow.v1';

interface ToastMessage {
  id: number;
  kind: 'info' | 'error';
  text: string;
}

function loadInitialGraph(): { graph: WorkflowGraph; presetId: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkflowGraph;
      if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        const matchedPreset = WORKFLOW_PRESETS.find((p) => p.id === parsed.id);
        return {
          graph: parsed,
          presetId:
            parsed.nodes.length === 0
              ? 'empty'
              : matchedPreset
                ? matchedPreset.id
                : 'custom',
        };
      }
    }
  } catch {
    // Fall back to default preset if storage is unreadable
  }
  return {
    graph: cloneGraph(WORKFLOW_PRESETS[0].graph),
    presetId: WORKFLOW_PRESETS[0].id,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialGraph(), []);

  const [history, setHistory] = useState(() => createHistoryState(initial.graph));
  const graph = history.present;

  const [activePresetId, setActivePresetId] = useState<string>(initial.presetId);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const [viewport, setViewport] = useState<ViewportState>({ x: 40, y: 36, zoom: 0.85 });
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [anchors, setAnchors] = useState<PortAnchorMap>({});

  const [isExecuting, setIsExecuting] = useState(false);
  const [executingNodeId, setExecutingNodeId] = useState<string | null>(null);
  const [executionMap, setExecutionMap] = useState<Record<string, NodeExecutionResult>>({});
  const [lastRunMs, setLastRunMs] = useState<number | null>(null);
  const [autoRun, setAutoRun] = useState(true);

  const [draft, setDraft] = useState<ConnectionDraft | null>(null);
  const [quickAdd, setQuickAdd] = useState<{
    screenX: number;
    screenY: number;
    worldX: number;
    worldY: number;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const graphRef = useRef(graph);
  graphRef.current = graph;

  const executionRunIdRef = useRef(0);
  const hasFittedInitiallyRef = useRef(false);

  const showToast = useCallback((text: string, kind: 'info' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3000);
  }, []);

  // Persist workflow graph to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(graph));
    } catch {
      // Ignore quota errors on very large custom uploaded images
    }
  }, [graph]);

  // Measure canvas container dimensions via ResizeObserver
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setCanvasSize({ width: rect.width, height: rect.height });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit view to encompass all nodes nicely with padding
  const fitViewToGraph = useCallback((targetGraph: WorkflowGraph) => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    if (targetGraph.nodes.length === 0) {
      setViewport({ x: 0, y: 0, zoom: 1 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const node of targetGraph.nodes) {
      const def = NODE_DEFINITION_MAP[node.type];
      const w = def?.width ?? 252;
      const h = node.collapsed
        ? 76
        : node.type === 'text_overlay'
          ? 400
          : node.type === 'color_grade'
            ? 380
            : node.type === 'image_source' || node.type === 'image_preview'
              ? 360
              : node.type === 'data_inspector' || node.type === 'color_palette'
                ? 300
                : 220;
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + w);
      maxY = Math.max(maxY, node.y + h);
    }

    const padX = 36;
    const padTop = 28;
    const padBottom = 84; // clearance for bottom toolbar & minimap
    const availW = Math.max(200, rect.width - padX * 2);
    const availH = Math.max(200, rect.height - padTop - padBottom);
    const contentW = Math.max(260, maxX - minX);
    const contentH = Math.max(200, maxY - minY);

    const nextZoom = Math.max(0.48, Math.min(1.0, Math.min(availW / contentW, availH / contentH)));
    const x = padX + (availW - contentW * nextZoom) / 2 - minX * nextZoom;
    const y = padTop + (availH - contentH * nextZoom) / 2 - minY * nextZoom;

    setViewport({ x: Math.round(x), y: Math.round(y), zoom: Number(nextZoom.toFixed(3)) });
  }, []);

  // Auto-fit once container size is known on first mount
  useEffect(() => {
    if (!hasFittedInitiallyRef.current && canvasSize.width > 0 && canvasSize.height > 0) {
      hasFittedInitiallyRef.current = true;
      fitViewToGraph(graphRef.current);
    }
  }, [canvasSize.width, canvasSize.height, fitViewToGraph]);

  // Measure port anchor centers in canvas world coordinates
  const measureAnchors = useCallback(() => {
    const container = canvasRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const { x: vx, y: vy, zoom } = viewportRef.current;
    if (zoom <= 0) return;

    const portEls = container.querySelectorAll<HTMLElement>('[data-port-anchor]');
    const nextAnchors: PortAnchorMap = {};

    portEls.forEach((el) => {
      const key = el.dataset.portAnchor;
      if (!key) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      nextAnchors[key] = {
        x: (cx - containerRect.left - vx) / zoom,
        y: (cy - containerRect.top - vy) / zoom,
      };
    });

    setAnchors(nextAnchors);
  }, []);

  useLayoutEffect(() => {
    measureAnchors();
    const raf = requestAnimationFrame(measureAnchors);
    return () => cancelAnimationFrame(raf);
  }, [graph.nodes, graph.edges, canvasSize.width, canvasSize.height, viewport.zoom, measureAnchors]);

  // Execute workflow graph live
  const runWorkflow = useCallback(
    async (targetGraph: WorkflowGraph, visualStepDelayMs = 45) => {
      const runId = ++executionRunIdRef.current;
      if (targetGraph.nodes.length === 0) {
        setExecutionMap({});
        setLastRunMs(0);
        return;
      }

      setIsExecuting(true);
      const startedAt = performance.now();

      try {
        const finalMap = await executeWorkflowLive(
          targetGraph,
          {
            onNodeStart: (nodeId) => {
              if (executionRunIdRef.current === runId) {
                setExecutingNodeId(nodeId);
              }
            },
            onNodeFinish: (result) => {
              if (executionRunIdRef.current === runId) {
                setExecutionMap((prev) => ({ ...prev, [result.nodeId]: result }));
              }
            },
          },
          visualStepDelayMs
        );

        if (executionRunIdRef.current === runId) {
          setExecutionMap(finalMap);
          setLastRunMs(Math.max(1, Math.round(performance.now() - startedAt)));
        }
      } catch (err) {
        if (executionRunIdRef.current === runId) {
          showToast(
            err instanceof Error ? err.message : '工作流执行失败',
            'error'
          );
        }
      } finally {
        if (executionRunIdRef.current === runId) {
          setExecutingNodeId(null);
          setIsExecuting(false);
        }
      }
    },
    [showToast]
  );

  // Trigger initial & auto-run execution whenever structure or params change
  const executionSignature = useMemo(
    () =>
      JSON.stringify({
        nodes: graph.nodes.map((n) => ({
          id: n.id,
          type: n.type,
          params: n.params,
          bypassed: !!n.bypassed,
        })),
        edges: graph.edges,
      }),
    [graph.nodes, graph.edges]
  );

  const initialRunDoneRef = useRef(false);
  useEffect(() => {
    if (!initialRunDoneRef.current) {
      initialRunDoneRef.current = true;
      void runWorkflow(graphRef.current, 0);
      return;
    }
    if (!autoRun) return;
    const timer = window.setTimeout(() => {
      void runWorkflow(graphRef.current, 0);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [executionSignature, autoRun, runWorkflow]);

  // --- Graph Mutation Helpers ---

  const commitGraph = useCallback((updater: (prev: WorkflowGraph) => WorkflowGraph) => {
    setHistory((prev) => pushHistory(prev, updater(prev.present)));
  }, []);

  const updateGraphSilent = useCallback((updater: (prev: WorkflowGraph) => WorkflowGraph) => {
    setHistory((prev) => ({ ...prev, present: updater(prev.present) }));
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = WORKFLOW_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const cloned = cloneGraph(preset.graph);
      setHistory(createHistoryState(cloned));
      setActivePresetId(preset.id);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setExecutionMap({});
      setQuickAdd(null);
      requestAnimationFrame(() => fitViewToGraph(cloned));
      void runWorkflow(cloned, 25);
    },
    [fitViewToGraph, runWorkflow]
  );

  const handleCreateEmpty = useCallback(() => {
    const empty = createEmptyGraph();
    setHistory(createHistoryState(empty));
    setActivePresetId('empty');
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setExecutionMap({});
    setLastRunMs(null);
    setViewport({ x: 0, y: 0, zoom: 1 });
  }, []);

  const addNodeAt = useCallback(
    (nodeType: string, worldX?: number, worldY?: number) => {
      const def = NODE_DEFINITION_MAP[nodeType];
      if (!def) return;

      const el = canvasRef.current;
      const rect = el?.getBoundingClientRect();
      const { x: vx, y: vy, zoom } = viewportRef.current;

      const centerWorldX =
        worldX ??
        (rect ? (rect.width / 2 - vx) / zoom - (def.width ?? 250) / 2 : 240);
      const centerWorldY =
        worldY ?? (rect ? (rect.height / 2 - vy) / zoom - 110 : 180);

      // Slight stagger so consecutive clicks don't stack directly on top of each other
      const jitter = (graphRef.current.nodes.length % 5) * 22;
      const newNode: WorkflowNode = {
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: nodeType,
        x: Math.round(centerWorldX + (worldX === undefined ? jitter : 0)),
        y: Math.round(centerWorldY + (worldY === undefined ? jitter : 0)),
        params: getDefaultParamsForNode(nodeType),
      };

      commitGraph((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
      }));
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
      if (activePresetId === 'empty') setActivePresetId('custom');
    },
    [activePresetId, commitGraph]
  );

  const handleUpdateParam = useCallback(
    (nodeId: string, key: string, value: string | number | boolean) => {
      updateGraphSilent((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, params: { ...n.params, [key]: value } } : n
        ),
      }));
    },
    [updateGraphSilent]
  );

  const handleUpdateNodeLabel = useCallback(
    (nodeId: string, label: string) => {
      updateGraphSilent((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, label } : n)),
      }));
    },
    [updateGraphSilent]
  );

  const handleResetNodeParams = useCallback(
    (nodeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, params: getDefaultParamsForNode(n.type) } : n
        ),
      }));
      showToast('已重置节点参数为默认值');
    },
    [commitGraph, showToast]
  );

  const handleToggleCollapse = useCallback(
    (nodeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, collapsed: !n.collapsed } : n
        ),
      }));
    },
    [commitGraph]
  );

  const handleToggleBypass = useCallback(
    (nodeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, bypassed: !n.bypassed } : n
        ),
      }));
    },
    [commitGraph]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const source = graphRef.current.nodes.find((n) => n.id === nodeId);
      if (!source) return;
      const copy: WorkflowNode = {
        ...source,
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: source.x + 36,
        y: source.y + 36,
        params: { ...source.params },
      };
      commitGraph((prev) => ({ ...prev, nodes: [...prev.nodes, copy] }));
      setSelectedNodeId(copy.id);
    },
    [commitGraph]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== nodeId),
        edges: prev.edges.filter(
          (e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId
        ),
      }));
      setSelectedNodeId((curr) => (curr === nodeId ? null : curr));
    },
    [commitGraph]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
      }));
      setSelectedEdgeId((curr) => (curr === edgeId ? null : curr));
    },
    [commitGraph]
  );

  const handleAutoLayout = useCallback(() => {
    if (graphRef.current.nodes.length === 0) return;
    const laidOutNodes = computeAutoLayout(
      graphRef.current.nodes,
      graphRef.current.edges
    );
    const nextGraph = { ...graphRef.current, nodes: laidOutNodes };
    commitGraph(() => nextGraph);
    requestAnimationFrame(() => fitViewToGraph(nextGraph));
    showToast('已按数据流拓扑自动整理卡片布局');
  }, [commitGraph, fitViewToGraph, showToast]);

  // --- Pointer Interactions: Dragging Nodes, Panning Canvas, Dragging Cables ---

  const handleStartDragNode = useCallback(
    (nodeId: string, e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);
      setQuickAdd(null);

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const initialGraph = graphRef.current;
      const targetNode = initialGraph.nodes.find((n) => n.id === nodeId);
      if (!targetNode) return;

      const startX = targetNode.x;
      const startY = targetNode.y;
      let moved = false;

      const onMove = (ev: globalThis.PointerEvent) => {
        const dx = (ev.clientX - startClientX) / viewportRef.current.zoom;
        const dy = (ev.clientY - startClientY) / viewportRef.current.zoom;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;

        const nextX = Math.round((startX + dx) / 4) * 4;
        const nextY = Math.round((startY + dy) / 4) * 4;

        updateGraphSilent((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === nodeId ? { ...n, x: nextX, y: nextY } : n
          ),
        }));
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (moved) {
          // Record pre-drag snapshot into history past for clean Undo
          setHistory((prev) => ({
            past: [...prev.past.slice(-39), initialGraph],
            present: prev.present,
            future: [],
          }));
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [updateGraphSilent]
  );

  const handleCanvasPointerDown = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setQuickAdd(null);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startVx = viewportRef.current.x;
    const startVy = viewportRef.current.y;

    const onMove = (ev: globalThis.PointerEvent) => {
      setViewport((prev) => ({
        ...prev,
        x: startVx + (ev.clientX - startClientX),
        y: startVy + (ev.clientY - startClientY),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  const handleCanvasWheel = useCallback((e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = canvasRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;

    setViewport((prev) => {
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      const nextZoom = Math.max(0.35, Math.min(1.75, prev.zoom * factor));
      const worldX = (pointerX - prev.x) / prev.zoom;
      const worldY = (pointerY - prev.y) / prev.zoom;
      return {
        zoom: Number(nextZoom.toFixed(3)),
        x: pointerX - worldX * nextZoom,
        y: pointerY - worldY * nextZoom,
      };
    });
  }, []);

  const handleStartConnect = useCallback(
    (
      nodeId: string,
      portId: string,
      direction: 'input' | 'output',
      portType: PortType,
      e: PointerEvent<HTMLButtonElement>
    ) => {
      if (e.button !== 0) return;
      const container = canvasRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const { x: vx, y: vy, zoom } = viewportRef.current;

      const anchorKey = `${nodeId}:${direction === 'output' ? 'out' : 'in'}:${portId}`;
      const existingAnchor = anchors[anchorKey];
      const startX =
        existingAnchor?.x ?? (e.clientX - rect.left - vx) / zoom;
      const startY =
        existingAnchor?.y ?? (e.clientY - rect.top - vy) / zoom;

      setDraft({
        fromNodeId: nodeId,
        fromPortId: portId,
        fromDirection: direction,
        portType,
        startX,
        startY,
        currentX: startX,
        currentY: startY,
      });

      const onMove = (ev: globalThis.PointerEvent) => {
        const curRect = canvasRef.current?.getBoundingClientRect();
        if (!curRect) return;
        const vp = viewportRef.current;
        const wx = (ev.clientX - curRect.left - vp.x) / vp.zoom;
        const wy = (ev.clientY - curRect.top - vp.y) / vp.zoom;
        setDraft((curr) =>
          curr ? { ...curr, currentX: wx, currentY: wy } : null
        );
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        setDraft(null);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [anchors]
  );

  const handleCompleteConnect = useCallback(
    (targetNodeId: string, targetPortId: string, targetDirection: 'input' | 'output') => {
      if (!draft) return;
      if (draft.fromDirection === targetDirection) {
        setDraft(null);
        return;
      }

      const sourceNodeId =
        draft.fromDirection === 'output' ? draft.fromNodeId : targetNodeId;
      const sourcePortId =
        draft.fromDirection === 'output' ? draft.fromPortId : targetPortId;
      const destNodeId =
        draft.fromDirection === 'output' ? targetNodeId : draft.fromNodeId;
      const destPortId =
        draft.fromDirection === 'output' ? targetPortId : draft.fromPortId;

      const validation = canConnectPorts(
        graphRef.current,
        sourceNodeId,
        sourcePortId,
        destNodeId,
        destPortId
      );

      if (!validation.valid) {
        showToast(validation.reason ?? '无法建立连线', 'error');
        setDraft(null);
        return;
      }

      const newEdge: WorkflowEdge = {
        id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceNodeId,
        sourcePortId,
        targetNodeId: destNodeId,
        targetPortId: destPortId,
      };

      // Replace any previous incoming cable on the same destination input port (ComfyUI behavior)
      commitGraph((prev) => ({
        ...prev,
        edges: [
          ...prev.edges.filter(
            (e) => !(e.targetNodeId === destNodeId && e.targetPortId === destPortId)
          ),
          newEdge,
        ],
      }));
      setDraft(null);
    },
    [commitGraph, draft, showToast]
  );

  // Drag-and-drop from Left Sidebar onto Canvas
  const handleCanvasDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleCanvasDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const nodeType = e.dataTransfer.getData('application/x-flowdeck-node');
      if (!nodeType || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const { x: vx, y: vy, zoom } = viewportRef.current;
      const worldX = (e.clientX - rect.left - vx) / zoom - 120;
      const worldY = (e.clientY - rect.top - vy) / zoom - 32;
      addNodeAt(nodeType, worldX, worldY);
    },
    [addNodeAt]
  );

  // Double-click or Right-click empty canvas -> Quick Add Node Search Menu
  const openQuickAddAtEvent = useCallback((e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const { x: vx, y: vy, zoom } = viewportRef.current;
    setQuickAdd({
      screenX: e.clientX,
      screenY: e.clientY,
      worldX: (e.clientX - rect.left - vx) / zoom,
      worldY: (e.clientY - rect.top - vy) / zoom,
    });
  }, []);

  // Import / Export Workflow JSON
  const handleExportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(graphRef.current, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${graphRef.current.id || 'flowdeck-workflow'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出工作流 JSON 文件');
  }, [showToast]);

  const handleImportJson = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as WorkflowGraph;
          if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
            throw new Error('JSON 缺少 nodes 或 edges 字段');
          }
          setHistory(createHistoryState(parsed));
          setActivePresetId('custom');
          setSelectedNodeId(null);
          setSelectedEdgeId(null);
          requestAnimationFrame(() => fitViewToGraph(parsed));
          showToast(`已导入工作流「${parsed.name || file.name}」`);
        } catch {
          showToast('导入失败：请选择有效的 FlowDeck 工作流 JSON 文件', 'error');
        }
      };
      reader.readAsText(file);
    },
    [fitViewToGraph, showToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditingText =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isEditingText) {
        e.preventDefault();
        if (e.shiftKey) {
          setHistory((prev) => redoHistory(prev));
        } else {
          setHistory((prev) => undoHistory(prev));
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !isEditingText) {
        e.preventDefault();
        setHistory((prev) => redoHistory(prev));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && !isEditingText) {
        if (selectedNodeId) {
          e.preventDefault();
          handleDuplicateNode(selectedNodeId);
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !isEditingText) {
        if (selectedNodeId) {
          e.preventDefault();
          handleDeleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          handleDeleteEdge(selectedEdgeId);
        }
        return;
      }

      if (e.key === 'Escape') {
        setQuickAdd(null);
        setDraft(null);
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleDeleteEdge,
    handleDeleteNode,
    handleDuplicateNode,
    selectedEdgeId,
    selectedNodeId,
  ]);

  // Precompute connected ports per node for instant port fill rendering
  const portConnectionsByNode = useMemo(() => {
    const inputs = new Map<string, Set<string>>();
    const outputs = new Map<string, Set<string>>();
    for (const edge of graph.edges) {
      if (!outputs.has(edge.sourceNodeId)) outputs.set(edge.sourceNodeId, new Set());
      outputs.get(edge.sourceNodeId)!.add(edge.sourcePortId);

      if (!inputs.has(edge.targetNodeId)) inputs.set(edge.targetNodeId, new Set());
      inputs.get(edge.targetNodeId)!.add(edge.targetPortId);
    }
    return { inputs, outputs };
  }, [graph.edges]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId]
  );

  const gridSpacing = Math.max(12, 24 * viewport.zoom);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0F1117] text-[#E6E9F0] overflow-hidden">
      <TopBar
        activePresetId={activePresetId}
        isExecuting={isExecuting}
        onSelectPreset={handleSelectPreset}
        onCreateEmpty={handleCreateEmpty}
        onRunWorkflow={() => void runWorkflow(graphRef.current, 60)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <NodeLibrarySidebar
          isOpen={sidebarOpen}
          onToggleOpen={() => setSidebarOpen((v) => !v)}
          onAddNode={(nodeType) => addNodeAt(nodeType)}
        />

        {/* Infinite Node Orchestration Canvas */}
        <main
          ref={canvasRef}
          data-testid="workflow-canvas"
          data-node-count={graph.nodes.length}
          data-edge-count={graph.edges.length}
          onPointerDown={handleCanvasPointerDown}
          onWheel={handleCanvasWheel}
          onDragOver={handleCanvasDragOver}
          onDrop={handleCanvasDrop}
          onDoubleClick={openQuickAddAtEvent}
          onContextMenu={openQuickAddAtEvent}
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
            backgroundSize: `${gridSpacing}px ${gridSpacing}px`,
            backgroundPosition: `${viewport.x}px ${viewport.y}px`,
          }}
          className="relative flex-1 min-w-0 h-full overflow-hidden bg-[#0D0F15] cursor-grab active:cursor-grabbing"
        >
          {/* Transformed World Plane */}
          <div
            style={{
              transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 pointer-events-none"
          >
            <ConnectionsLayer
              nodes={graph.nodes}
              edges={graph.edges}
              anchors={anchors}
              selectedEdgeId={selectedEdgeId}
              activeNodeId={executingNodeId}
              draft={draft}
              onSelectEdge={(edgeId) => {
                setSelectedEdgeId(edgeId);
                setSelectedNodeId(null);
              }}
              onDeleteEdge={handleDeleteEdge}
            />

            <div className="pointer-events-auto">
              {graph.nodes.map((node) => (
                <NodeCard
                  key={node.id}
                  node={node}
                  isSelected={selectedNodeId === node.id}
                  isExecutingNode={executingNodeId === node.id}
                  executionResult={executionMap[node.id]}
                  connectedInputs={
                    portConnectionsByNode.inputs.get(node.id) ?? new Set()
                  }
                  connectedOutputs={
                    portConnectionsByNode.outputs.get(node.id) ?? new Set()
                  }
                  draggingPortType={draft?.portType ?? null}
                  draggingFromDirection={draft?.fromDirection ?? null}
                  onSelect={(id) => {
                    setSelectedNodeId(id);
                    setSelectedEdgeId(null);
                  }}
                  onStartDragNode={handleStartDragNode}
                  onStartConnect={handleStartConnect}
                  onCompleteConnect={handleCompleteConnect}
                  onUpdateParam={handleUpdateParam}
                  onToggleCollapse={handleToggleCollapse}
                  onToggleBypass={handleToggleBypass}
                  onDuplicate={handleDuplicateNode}
                  onDelete={handleDeleteNode}
                />
              ))}
            </div>
          </div>

          {/* Empty Canvas State */}
          {graph.nodes.length === 0 && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 px-6"
            >
              <div className="pointer-events-auto max-w-md w-full rounded-2xl bg-[#151822]/95 border border-[#262C3C] p-6 text-center shadow-2xl shadow-black/40">
                <div className="mx-auto w-10 h-10 rounded-xl bg-[#1E2332] border border-[#2D3548] flex items-center justify-center text-sky-400">
                  <Layers className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-[#F1F5F9]">
                  从空白画布开始编排工作流
                </h2>
                <p className="mt-1.5 text-xs text-[#8C96AA] leading-relaxed">
                  从左侧节点组件库拖拽卡片到画布，或双击任意空白处打开快捷节点菜单，连接输入与输出端口即可实时运行。
                </p>
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => addNodeAt('image_source')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-sky-400 text-[#0B0E14] hover:bg-sky-300 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>添加图像源卡片</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset(WORKFLOW_PRESETS[0].id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1E2332] text-[#E6E9F0] hover:bg-[#272E42] border border-[#2D3548] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                    <span>载入示例模板</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Toast Notification Banner */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border shadow-xl ${
                toast.kind === 'error'
                  ? 'bg-[#2A161D] border-rose-500/40 text-rose-200'
                  : 'bg-[#161B26] border-[#2C354A] text-[#E6E9F0]'
              }`}
            >
              {toast.kind === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              )}
              <span>{toast.text}</span>
            </div>
          )}

          {/* Bottom Floating Canvas Toolbar */}
          <CanvasToolbar
            zoom={viewport.zoom}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            autoRun={autoRun}
            onUndo={() => setHistory((prev) => undoHistory(prev))}
            onRedo={() => setHistory((prev) => redoHistory(prev))}
            onAutoLayout={handleAutoLayout}
            onFitView={() => fitViewToGraph(graphRef.current)}
            onZoomIn={() =>
              setViewport((prev) => ({
                ...prev,
                zoom: Math.min(1.75, Number((prev.zoom * 1.15).toFixed(3))),
              }))
            }
            onZoomOut={() =>
              setViewport((prev) => ({
                ...prev,
                zoom: Math.max(0.35, Number((prev.zoom / 1.15).toFixed(3))),
              }))
            }
            onToggleAutoRun={() => setAutoRun((v) => !v)}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
          />

          {/* Interactive Bottom-Right Minimap */}
          <Minimap
            nodes={graph.nodes}
            viewport={viewport}
            canvasSize={canvasSize}
            onPanToWorldPoint={(wx, wy) => {
              setViewport((prev) => ({
                ...prev,
                x: canvasSize.width / 2 - wx * prev.zoom,
                y: canvasSize.height / 2 - wy * prev.zoom,
              }));
            }}
          />

          {/* Quick Add Node Search Popover */}
          {quickAdd && (
            <QuickAddMenu
              screenX={quickAdd.screenX}
              screenY={quickAdd.screenY}
              onSelect={(nodeType) => {
                addNodeAt(nodeType, quickAdd.worldX - 120, quickAdd.worldY - 24);
                setQuickAdd(null);
              }}
              onClose={() => setQuickAdd(null)}
            />
          )}
        </main>

        <InspectorPanel
          graph={graph}
          selectedNode={selectedNode}
          executionMap={executionMap}
          lastRunMs={lastRunMs}
          onUpdateNodeLabel={handleUpdateNodeLabel}
          onUpdateParam={handleUpdateParam}
          onResetNodeParams={handleResetNodeParams}
          onDeleteEdge={handleDeleteEdge}
          onDeleteNode={handleDeleteNode}
          onSelectNode={(id) => {
            setSelectedNodeId(id);
            setSelectedEdgeId(null);
          }}
        />
      </div>
    </div>
  );
}
