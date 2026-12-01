import { NODE_DEFINITION_MAP, PORT_TYPE_META } from '../data/nodeRegistry';
import type {
  ConnectionDraft,
  PortAnchorMap,
  WorkflowEdge,
  WorkflowNode,
} from '../types/workflow';

interface ConnectionsLayerProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  anchors: PortAnchorMap;
  selectedEdgeId: string | null;
  activeNodeId: string | null;
  draft: ConnectionDraft | null;
  onSelectEdge: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

function buildBezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const curvature = Math.max(54, Math.min(220, dx * 0.48));
  const c1x = x1 + curvature;
  const c2x = x2 - curvature;
  return `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
}

export function ConnectionsLayer({
  nodes,
  edges,
  anchors,
  selectedEdgeId,
  activeNodeId,
  draft,
  onSelectEdge,
  onDeleteEdge,
}: ConnectionsLayerProps) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <svg
      aria-label="节点连线画布层"
      className="absolute inset-0 overflow-visible pointer-events-none"
      width="1"
      height="1"
    >
      {edges.map((edge) => {
        const start = anchors[`${edge.sourceNodeId}:out:${edge.sourcePortId}`];
        const end = anchors[`${edge.targetNodeId}:in:${edge.targetPortId}`];
        if (!start || !end) return null;

        const sourceNode = nodeMap.get(edge.sourceNodeId);
        const sourceDef = sourceNode ? NODE_DEFINITION_MAP[sourceNode.type] : undefined;
        const sourcePort = sourceDef?.outputs.find((p) => p.id === edge.sourcePortId);
        const strokeColor = sourcePort
          ? PORT_TYPE_META[sourcePort.type].color
          : '#94A3B8';

        const isSelected = selectedEdgeId === edge.id;
        const isFlowing =
          activeNodeId === edge.targetNodeId || activeNodeId === edge.sourceNodeId;
        const path = buildBezierPath(start.x, start.y, end.x, end.y);
        const midX = (start.x + end.x) / 2;
        const midY = (start.y + end.y) / 2;

        return (
          <g key={edge.id} className="pointer-events-auto">
            {/* Wide invisible hit target for easy click selection */}
            <path
              d={path}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              className="cursor-pointer"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectEdge(edge.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDeleteEdge(edge.id);
              }}
            />

            {/* Soft dark outer casing for contrast over overlapping wires */}
            <path
              d={path}
              fill="none"
              stroke="#0B0D13"
              strokeWidth={isSelected ? 6 : 4.5}
              strokeLinecap="round"
              className="pointer-events-none"
            />

            {/* Primary colored Bezier cable */}
            <path
              d={path}
              fill="none"
              stroke={strokeColor}
              strokeOpacity={isSelected ? 1 : 0.82}
              strokeWidth={isSelected ? 3 : 2.25}
              strokeLinecap="round"
              className="pointer-events-none transition-opacity"
            />

            {/* Active flow pulse during real workflow execution */}
            {isFlowing && (
              <path
                d={path}
                fill="none"
                stroke="#F8FAFC"
                strokeWidth={2.2}
                strokeLinecap="round"
                className="pointer-events-none wire-flowing"
              />
            )}

            {/* Mid-wire disconnect button when cable is selected */}
            {isSelected && (
              <g
                transform={`translate(${midX}, ${midY})`}
                role="button"
                tabIndex={0}
                aria-label="断开此连线"
                className="cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onDeleteEdge(edge.id);
                }}
              >
                <circle
                  r={10}
                  fill="#181C26"
                  stroke="#F43F5E"
                  strokeWidth={1.5}
                />
                <path
                  d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                  stroke="#F8FAFC"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              </g>
            )}
          </g>
        );
      })}

      {/* Live dragging cable draft */}
      {draft && (
        <path
          d={
            draft.fromDirection === 'output'
              ? buildBezierPath(
                  draft.startX,
                  draft.startY,
                  draft.currentX,
                  draft.currentY
                )
              : buildBezierPath(
                  draft.currentX,
                  draft.currentY,
                  draft.startX,
                  draft.startY
                )
          }
          fill="none"
          stroke={PORT_TYPE_META[draft.portType].color}
          strokeWidth={2.5}
          strokeDasharray="6 5"
          strokeLinecap="round"
          className="pointer-events-none"
        />
      )}
    </svg>
  );
}
