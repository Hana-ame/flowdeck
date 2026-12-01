export type PortType = 'IMAGE' | 'TEXT' | 'NUMBER' | 'COLOR' | 'DATA' | 'ANY';

export type NodeCategory =
  | 'image'
  | 'composite'
  | 'text'
  | 'logic'
  | 'data';

export interface PortDefinition {
  id: string;
  label: string;
  type: PortType;
}

export type ParamControlType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'slider'
  | 'select'
  | 'color'
  | 'boolean'
  | 'image-preset';

export interface NodeParamSchema {
  key: string;
  label: string;
  control: ParamControlType;
  defaultValue: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  /** Hide parameter in compact node card body (still editable in Inspector) */
  inspectorOnly?: boolean;
}

export interface NodeDefinition {
  type: string;
  title: string;
  category: NodeCategory;
  description: string;
  width?: number;
  inputs: PortDefinition[];
  outputs: PortDefinition[];
  params: NodeParamSchema[];
}

export interface WorkflowNode {
  id: string;
  type: string;
  label?: string;
  x: number;
  y: number;
  params: Record<string, string | number | boolean>;
  collapsed?: boolean;
  bypassed?: boolean;
}

export interface WorkflowEdge {
  id: string;
  sourceNodeId: string;
  sourcePortId: string;
  targetNodeId: string;
  targetPortId: string;
}

export interface WorkflowGraph {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface ImagePayload {
  kind: 'image';
  dataUrl: string;
  width: number;
  height: number;
  label?: string;
}

export type RuntimeValue =
  | string
  | number
  | boolean
  | Record<string, unknown>
  | unknown[]
  | ImagePayload
  | null
  | undefined;

export type NodeRunStatus = 'idle' | 'running' | 'completed' | 'bypassed' | 'error';

export interface NodeExecutionResult {
  nodeId: string;
  status: NodeRunStatus;
  outputs: Record<string, RuntimeValue>;
  durationMs: number;
  error?: string;
  updatedAt: number;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface ConnectionDraft {
  fromNodeId: string;
  fromPortId: string;
  fromDirection: 'output' | 'input';
  portType: PortType;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

export interface PortAnchorMap {
  [key: string]: { x: number; y: number };
}
