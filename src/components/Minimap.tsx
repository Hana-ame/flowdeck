import type { PointerEvent } from 'react';
import { CATEGORY_META, NODE_DEFINITION_MAP } from '../data/nodeRegistry';
import type { ViewportState, WorkflowNode } from '../types/workflow';

interface MinimapProps {
  nodes: WorkflowNode[];
  viewport: ViewportState;
  canvasSize: { width: number; height: number };
  onPanToWorldPoint: (worldX: number, worldY: number) => void;
}

export function Minimap({
  nodes,
  viewport,
  canvasSize,
  onPanToWorldPoint,
}: MinimapProps) {
  if (nodes.length === 0 || canvasSize.width === 0 || canvasSize.height === 0) {
    return null;
  }

  const MAP_W = 176;
  const MAP_H = 108;
  const PADDING = 80;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    const w = NODE_DEFINITION_MAP[n.type]?.width ?? 250;
    const h = n.collapsed ? 54 : 230;
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + w);
    maxY = Math.max(maxY, n.y + h);
  }

  // Include current viewport bounds so indicator stays visible
  const viewLeft = -viewport.x / viewport.zoom;
  const viewTop = -viewport.y / viewport.zoom;
  const viewW = canvasSize.width / viewport.zoom;
  const viewH = canvasSize.height / viewport.zoom;

  minX = Math.min(minX, viewLeft) - PADDING;
  minY = Math.min(minY, viewTop) - PADDING;
  maxX = Math.max(maxX, viewLeft + viewW) + PADDING;
  maxY = Math.max(maxY, viewTop + viewH) + PADDING;

  const worldW = Math.max(1, maxX - minX);
  const worldH = Math.max(1, maxY - minY);
  const scale = Math.min(MAP_W / worldW, MAP_H / worldH);

  const offsetX = (MAP_W - worldW * scale) / 2;
  const offsetY = (MAP_H - worldH * scale) / 2;

  const toMapX = (wx: number) => offsetX + (wx - minX) * scale;
  const toMapY = (wy: number) => offsetY + (wy - minY) * scale;

  const handleClick = (e: PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const worldX = (mx - offsetX) / scale + minX;
    const worldY = (my - offsetY) / scale + minY;
    onPanToWorldPoint(worldX, worldY);
  };

  return (
    <div
      aria-label="画布缩略导航图"
      className="hidden lg:block absolute bottom-4 right-4 z-20 rounded-xl bg-[#13161E]/95 border border-[#262C3C] p-1.5 shadow-lg shadow-black/40"
    >
      <svg
        width={MAP_W}
        height={MAP_H}
        onPointerDown={handleClick}
        className="block rounded-lg bg-[#0D1016] cursor-pointer"
      >
        {nodes.map((node) => {
          const def = NODE_DEFINITION_MAP[node.type];
          const w = (def?.width ?? 250) * scale;
          const h = (node.collapsed ? 54 : 210) * scale;
          const color = def ? CATEGORY_META[def.category].accent : '#94A3B8';
          return (
            <rect
              key={node.id}
              x={toMapX(node.x)}
              y={toMapY(node.y)}
              width={Math.max(4, w)}
              height={Math.max(3, h)}
              rx={2}
              fill={color}
              fillOpacity={0.72}
            />
          );
        })}

        {/* Active viewport frame */}
        <rect
          x={toMapX(viewLeft)}
          y={toMapY(viewTop)}
          width={Math.max(8, viewW * scale)}
          height={Math.max(8, viewH * scale)}
          rx={2}
          fill="rgba(56, 189, 248, 0.08)"
          stroke="#38BDF8"
          strokeWidth={1.2}
        />
      </svg>
    </div>
  );
}
