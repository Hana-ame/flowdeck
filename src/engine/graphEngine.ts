import { NODE_DEFINITION_MAP } from '../data/nodeRegistry';
import type {
  PortType,
  RuntimeValue,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
} from '../types/workflow';

export interface ConnectValidationResult {
  valid: boolean;
  reason?: string;
}

export function isPortTypeCompatible(sourceType: PortType, targetType: PortType): boolean {
  if (sourceType === 'ANY' || targetType === 'ANY') return true;
  if (sourceType === targetType) return true;
  // Allow NUMBER -> TEXT coercion for template/text convenience
  if (sourceType === 'NUMBER' && targetType === 'TEXT') return true;
  return false;
}

/**
 * Checks if adding a directed edge sourceNodeId -> targetNodeId introduces a cycle.
 */
export function wouldCreateCycle(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  sourceNodeId: string,
  targetNodeId: string
): boolean {
  if (sourceNodeId === targetNodeId) return true;

  const adjacency = new Map<string, string[]>();
  for (const node of nodes) {
    adjacency.set(node.id, []);
  }
  for (const edge of edges) {
    const list = adjacency.get(edge.sourceNodeId);
    if (list) list.push(edge.targetNodeId);
  }
  // Candidate edge: source -> target; check if target can already reach source
  const visited = new Set<string>();
  const stack: string[] = [targetNodeId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === sourceNodeId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    const next = adjacency.get(current) ?? [];
    for (const neighbor of next) {
      if (!visited.has(neighbor)) {
        stack.push(neighbor);
      }
    }
  }
  return false;
}

export function canConnectPorts(
  graph: WorkflowGraph,
  sourceNodeId: string,
  sourcePortId: string,
  targetNodeId: string,
  targetPortId: string
): ConnectValidationResult {
  if (sourceNodeId === targetNodeId) {
    return { valid: false, reason: '不能连接同一节点的输入与输出端口' };
  }

  const sourceNode = graph.nodes.find((n) => n.id === sourceNodeId);
  const targetNode = graph.nodes.find((n) => n.id === targetNodeId);
  if (!sourceNode || !targetNode) {
    return { valid: false, reason: '目标节点不存在' };
  }

  const sourceDef = NODE_DEFINITION_MAP[sourceNode.type];
  const targetDef = NODE_DEFINITION_MAP[targetNode.type];
  if (!sourceDef || !targetDef) {
    return { valid: false, reason: '未知节点类型' };
  }

  const sourcePort = sourceDef.outputs.find((p) => p.id === sourcePortId);
  const targetPort = targetDef.inputs.find((p) => p.id === targetPortId);
  if (!sourcePort || !targetPort) {
    return { valid: false, reason: '端口定义不匹配' };
  }

  if (!isPortTypeCompatible(sourcePort.type, targetPort.type)) {
    return {
      valid: false,
      reason: `类型不兼容：${sourcePort.type} 无法连接到 ${targetPort.type}`,
    };
  }

  const duplicate = graph.edges.some(
    (e) =>
      e.sourceNodeId === sourceNodeId &&
      e.sourcePortId === sourcePortId &&
      e.targetNodeId === targetNodeId &&
      e.targetPortId === targetPortId
  );
  if (duplicate) {
    return { valid: false, reason: '该连线已存在' };
  }

  if (wouldCreateCycle(graph.nodes, graph.edges, sourceNodeId, targetNodeId)) {
    return { valid: false, reason: '检测到循环依赖，工作流必须为有向无环图 (DAG)' };
  }

  return { valid: true };
}

export interface TopologicalSortResult {
  order: string[];
  hasCycle: boolean;
}

/**
 * Deterministic Kahn's topological sort; preserves node x/y reading order among ties.
 */
export function topologicalSort(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): TopologicalSortResult {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.sourceNodeId) || !nodeMap.has(edge.targetNodeId)) continue;
    adjacency.get(edge.sourceNodeId)!.push(edge.targetNodeId);
    inDegree.set(edge.targetNodeId, (inDegree.get(edge.targetNodeId) ?? 0) + 1);
  }

  const sortQueue = (ids: string[]) =>
    ids.sort((a, b) => {
      const na = nodeMap.get(a)!;
      const nb = nodeMap.get(b)!;
      if (na.x !== nb.x) return na.x - nb.x;
      return na.y - nb.y;
    });

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  sortQueue(queue);

  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    order.push(id);
    const neighbors = adjacency.get(id) ?? [];
    for (const nextId of neighbors) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        queue.push(nextId);
        sortQueue(queue);
      }
    }
  }

  return {
    order,
    hasCycle: order.length !== nodes.length,
  };
}

/**
 * Computes clean left-to-right layered DAG layout coordinates with guaranteed non-overlap.
 */
export function computeAutoLayout(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): WorkflowNode[] {
  if (nodes.length === 0) return [];

  const { order } = topologicalSort(nodes, edges);
  const depthMap = new Map<string, number>();

  for (const id of order) {
    depthMap.set(id, 0);
  }

  // Assign each node the longest path depth from source nodes
  for (const id of order) {
    const currentDepth = depthMap.get(id) ?? 0;
    const outgoing = edges.filter((e) => e.sourceNodeId === id);
    for (const edge of outgoing) {
      const prev = depthMap.get(edge.targetNodeId) ?? 0;
      if (currentDepth + 1 > prev) {
        depthMap.set(edge.targetNodeId, currentDepth + 1);
      }
    }
  }

  // Group nodes by layer
  const layers = new Map<number, WorkflowNode[]>();
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  for (const id of order) {
    const node = nodeById.get(id);
    if (!node) continue;
    const layer = depthMap.get(id) ?? 0;
    const list = layers.get(layer) ?? [];
    list.push(node);
    layers.set(layer, list);
  }

  // Include any remaining nodes if graph somehow had disconnected cycles
  for (const node of nodes) {
    if (!depthMap.has(node.id)) {
      const list = layers.get(0) ?? [];
      list.push(node);
      layers.set(0, list);
    }
  }

  const COL_GAP = 344;
  const START_X = 48;
  const START_Y = 48;
  const ROW_PADDING = 36;

  const estimateHeight = (node: WorkflowNode): number => {
    if (node.collapsed) return 76;
    if (node.type === 'image_source') return 360;
    if (node.type === 'image_preview') return 360;
    if (node.type === 'text_overlay') return 400;
    if (node.type === 'color_grade') return 380;
    if (node.type === 'image_blend') return 305;
    if (node.type === 'color_palette') return 300;
    if (node.type === 'data_inspector') return 300;
    const def = NODE_DEFINITION_MAP[node.type];
    if (!def) return 220;
    const portRows = Math.max(def.inputs.length, def.outputs.length);
    const visibleParams = def.params.filter((p) => !p.inspectorOnly).length;
    return 96 + portRows * 28 + visibleParams * 54;
  };

  const positioned = new Map<string, { x: number; y: number }>();

  const sortedLayerKeys = [...layers.keys()].sort((a, b) => a - b);
  for (const layerIdx of sortedLayerKeys) {
    const colNodes = layers.get(layerIdx)!;
    // Order within column by previous y to keep mental map stable
    colNodes.sort((a, b) => a.y - b.y);
    let cursorY = START_Y;
    for (const node of colNodes) {
      positioned.set(node.id, {
        x: START_X + layerIdx * COL_GAP,
        y: cursorY,
      });
      cursorY += estimateHeight(node) + ROW_PADDING;
    }
  }

  return nodes.map((node) => {
    const nextPos = positioned.get(node.id);
    if (!nextPos) return node;
    return { ...node, x: nextPos.x, y: nextPos.y };
  });
}

// --- Pure Color & Data Helpers ---

function hexToHsl(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);

  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }

  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function computeColorHarmony(baseHex: string, harmony: string): string[] {
  const safeHex = /^#[0-9A-Fa-f]{3,6}$/.test(baseHex) ? baseHex : '#F59E0B';
  const [h, s, l] = hexToHsl(safeHex);

  switch (harmony) {
    case 'analogous':
      return [
        hslToHex(h, s, l),
        hslToHex(h + 28, s, l),
        hslToHex(h - 28, s, l),
        hslToHex(h + 14, Math.max(15, s - 15), Math.min(82, l + 16)),
      ];
    case 'triad':
      return [
        hslToHex(h, s, l),
        hslToHex(h + 120, s, l),
        hslToHex(h + 240, s, l),
        hslToHex(h, Math.max(12, s - 20), Math.max(16, l - 22)),
      ];
    case 'monochrome':
      return [
        hslToHex(h, s, l),
        hslToHex(h, s, Math.min(86, l + 18)),
        hslToHex(h, s, Math.max(12, l - 14)),
        hslToHex(h, Math.max(8, s - 16), Math.max(10, l - 26)),
      ];
    case 'complementary':
    default:
      return [
        hslToHex(h, s, l),
        hslToHex(h + 180, s, l),
        hslToHex(h, Math.max(10, s - 18), Math.min(85, l + 18)),
        hslToHex(h + 180, Math.max(10, s - 22), Math.max(14, l - 20)),
      ];
  }
}

export function extractJsonPath(data: RuntimeValue, path: string): string {
  if (data === null || data === undefined) return '';
  const trimmed = path.trim();
  if (!trimmed) {
    return typeof data === 'string' ? data : JSON.stringify(data);
  }
  const segments = trimmed.split('.').filter(Boolean);
  let cursor: unknown = data;
  for (const seg of segments) {
    if (cursor === null || cursor === undefined) return '';
    if (Array.isArray(cursor)) {
      const idx = Number(seg);
      cursor = Number.isInteger(idx) ? cursor[idx] : undefined;
    } else if (typeof cursor === 'object') {
      cursor = (cursor as Record<string, unknown>)[seg];
    } else {
      return '';
    }
  }
  if (cursor === null || cursor === undefined) return '';
  if (typeof cursor === 'object') return JSON.stringify(cursor);
  return String(cursor);
}

/**
 * Evaluates pure non-Canvas nodes deterministically.
 */
export function evaluatePureNode(
  node: WorkflowNode,
  inputs: Record<string, RuntimeValue>
): Record<string, RuntimeValue> {
  if (node.bypassed) {
    const firstInput = Object.values(inputs).find((v) => v !== undefined);
    const def = NODE_DEFINITION_MAP[node.type];
    if (!def || def.outputs.length === 0) return {};
    return { [def.outputs[0].id]: firstInput ?? null };
  }

  switch (node.type) {
    case 'text_input': {
      return { text: String(node.params.value ?? '') };
    }

    case 'template_merge': {
      const template = String(node.params.template ?? '{{a}} {{b}}');
      const a = inputs.a !== undefined && inputs.a !== null ? String(inputs.a) : '';
      const b = inputs.b !== undefined && inputs.b !== null ? String(inputs.b) : '';
      const merged = template.replace(/\{\{\s*a\s*\}\}/g, a).replace(/\{\{\s*b\s*\}\}/g, b);
      return { text: merged };
    }

    case 'text_transform': {
      const raw = inputs.text !== undefined && inputs.text !== null ? String(inputs.text) : '';
      const mode = String(node.params.mode ?? 'upper');
      let out = raw;
      if (mode === 'upper') out = raw.toUpperCase();
      else if (mode === 'lower') out = raw.toLowerCase();
      else if (mode === 'trim') out = raw.trim();
      else if (mode === 'bracket') out = raw ? `「${raw}」` : '';
      return { text: out, length: out.length };
    }

    case 'number_slider': {
      const val = Number(node.params.value ?? 0);
      return { value: Number.isFinite(val) ? val : 0 };
    }

    case 'math_operation': {
      const a = Number(inputs.a ?? 0);
      const b = inputs.b !== undefined ? Number(inputs.b) : Number(node.params.fallbackB ?? 1);
      const op = String(node.params.operator ?? 'add');
      let result = 0;
      switch (op) {
        case 'subtract':
          result = a - b;
          break;
        case 'multiply':
          result = a * b;
          break;
        case 'divide':
          result = b === 0 ? 0 : Number((a / b).toFixed(4));
          break;
        case 'max':
          result = Math.max(a, b);
          break;
        case 'min':
          result = Math.min(a, b);
          break;
        case 'add':
        default:
          result = a + b;
          break;
      }
      return { result };
    }

    case 'condition_switch': {
      const score = Number(inputs.score ?? 0);
      const threshold = Number(node.params.threshold ?? 100);
      const op = String(node.params.operator ?? 'gte');
      let passed = false;
      if (op === 'gte') passed = score >= threshold;
      else if (op === 'gt') passed = score > threshold;
      else if (op === 'lt') passed = score < threshold;
      else if (op === 'eq') passed = score === threshold;

      return {
        output: passed ? (inputs.whenTrue ?? true) : (inputs.whenFalse ?? false),
        matched: passed ? 1 : 0,
      };
    }

    case 'color_palette': {
      const baseColor = String(node.params.baseColor ?? '#F59E0B');
      const harmony = String(node.params.harmony ?? 'complementary');
      const colors = computeColorHarmony(baseColor, harmony);
      return {
        color: colors[0],
        palette: {
          harmony,
          primary: colors[0],
          colors,
        },
      };
    }

    case 'json_builder': {
      const tag = String(node.params.tag ?? 'batch');
      const payload: Record<string, unknown> = {
        tag,
        title: inputs.title !== undefined ? String(inputs.title) : null,
        metric: inputs.metric !== undefined ? Number(inputs.metric) : null,
        meta: inputs.meta ?? null,
      };
      return { json: payload };
    }

    case 'json_extract': {
      const path = String(node.params.path ?? '');
      return { value: extractJsonPath(inputs.data, path) };
    }

    case 'data_inspector': {
      return { preview: inputs.input ?? null };
    }

    default:
      return {};
  }
}

/**
 * Executes a pure (non-canvas) workflow graph in topological order.
 */
export function executeGraphPure(
  graph: WorkflowGraph
): Record<string, Record<string, RuntimeValue>> {
  const { order, hasCycle } = topologicalSort(graph.nodes, graph.edges);
  if (hasCycle) {
    throw new Error('Workflow contains a cycle');
  }

  const results: Record<string, Record<string, RuntimeValue>> = {};
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

  for (const nodeId of order) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;

    const incomingEdges = graph.edges.filter((e) => e.targetNodeId === nodeId);
    const resolvedInputs: Record<string, RuntimeValue> = {};
    for (const edge of incomingEdges) {
      const upstream = results[edge.sourceNodeId];
      if (upstream && edge.sourcePortId in upstream) {
        resolvedInputs[edge.targetPortId] = upstream[edge.sourcePortId];
      }
    }

    results[nodeId] = evaluatePureNode(node, resolvedInputs);
  }

  return results;
}

// --- Undo / Redo History Stack ---

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  nextPresent: T,
  maxDepth = 40
): HistoryState<T> {
  const nextPast = [...state.past, state.present];
  if (nextPast.length > maxDepth) {
    nextPast.shift();
  }
  return {
    past: nextPast,
    present: nextPresent,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const nextPast = state.past.slice(0, -1);
  return {
    past: nextPast,
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  const nextFuture = state.future.slice(1);
  return {
    past: [...state.past, state.present],
    present: next,
    future: nextFuture,
  };
}
