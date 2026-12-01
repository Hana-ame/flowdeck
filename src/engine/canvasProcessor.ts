import { SAMPLE_IMAGES } from '../data/nodeRegistry';
import type {
  ImagePayload,
  NodeExecutionResult,
  RuntimeValue,
  WorkflowGraph,
  WorkflowNode,
} from '../types/workflow';
import { evaluatePureNode, topologicalSort } from './graphEngine';

const IMAGE_NODES = new Set([
  'image_source',
  'color_grade',
  'text_overlay',
  'image_blend',
  'resize_frame',
  'image_preview',
]);

const loadedImageCache = new Map<string, HTMLImageElement>();

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  if (loadedImageCache.has(src)) {
    return Promise.resolve(loadedImageCache.get(src)!);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (src.startsWith('/src/') || src.startsWith('http')) {
        loadedImageCache.set(src, img);
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`无法加载图像素材: ${src.slice(0, 60)}`));
    img.src = src;
  });
}

function createProceduralImagePayload(): ImagePayload {
  const width = 800;
  const height = 600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.5, '#1E293B');
  grad.addColorStop(1, '#312E81');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Sculptural geometric circles
  const radial = ctx.createRadialGradient(540, 220, 20, 540, 220, 240);
  radial.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  radial.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
  radial.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(540, 220, 148, 0, Math.PI * 2);
  ctx.stroke();

  return {
    kind: 'image',
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    label: '程序化渐变网格',
  };
}

function isImagePayload(value: RuntimeValue): value is ImagePayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    (value as ImagePayload).kind === 'image' &&
    typeof (value as ImagePayload).dataUrl === 'string'
  );
}

async function evaluateImageNode(
  node: WorkflowNode,
  inputs: Record<string, RuntimeValue>
): Promise<Record<string, RuntimeValue>> {
  if (node.bypassed) {
    const passthrough = inputs.image ?? inputs.base ?? null;
    return { image: passthrough };
  }

  switch (node.type) {
    case 'image_source': {
      const preset = String(node.params.preset ?? 'architecture');
      if (preset === 'procedural') {
        const payload = createProceduralImagePayload();
        return {
          image: payload,
          info: { source: 'procedural', width: payload.width, height: payload.height },
        };
      }

      const customUrl = String(node.params.customDataUrl ?? '');
      const matched = SAMPLE_IMAGES.find((item) => item.id === preset) ?? SAMPLE_IMAGES[0];
      const targetUrl = preset === 'custom' && customUrl ? customUrl : matched.url;

      const img = await loadHtmlImage(targetUrl);
      const maxWidth = 720;
      const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);

      const payload: ImagePayload = {
        kind: 'image',
        dataUrl: canvas.toDataURL('image/jpeg', 0.92),
        width,
        height,
        label: preset === 'custom' && customUrl ? '自定义上传图像' : matched.label,
      };
      return {
        image: payload,
        info: {
          label: payload.label,
          width,
          height,
          ratio: Number((width / height).toFixed(2)),
        },
      };
    }

    case 'color_grade': {
      const src = inputs.image;
      if (!isImagePayload(src)) return { image: null };
      const img = await loadHtmlImage(src.dataUrl);
      const brightness = Number(node.params.brightness ?? 100);
      const contrast =
        inputs.contrastIn !== undefined
          ? Number(inputs.contrastIn)
          : Number(node.params.contrast ?? 100);
      const saturation = Number(node.params.saturation ?? 100);
      const hue = Number(node.params.hue ?? 0);
      const sepia = Number(node.params.sepia ?? 0);
      const blur = Number(node.params.blur ?? 0);

      const canvas = document.createElement('canvas');
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext('2d')!;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) hue-rotate(${hue}deg) sepia(${sepia}%) blur(${blur}px)`;
      ctx.drawImage(img, 0, 0, src.width, src.height);
      ctx.filter = 'none';

      return {
        image: {
          kind: 'image',
          dataUrl: canvas.toDataURL('image/jpeg', 0.92),
          width: src.width,
          height: src.height,
          label: `${src.label ?? '图像'} · 调色`,
        },
      };
    }

    case 'text_overlay': {
      const src = inputs.image;
      if (!isImagePayload(src)) return { image: null };
      const img = await loadHtmlImage(src.dataUrl);

      const title =
        inputs.title !== undefined && String(inputs.title).trim() !== ''
          ? String(inputs.title)
          : String(node.params.fallbackTitle ?? '');
      const subtitle = String(node.params.subtitle ?? '');
      const accent =
        inputs.accent !== undefined && /^#/.test(String(inputs.accent))
          ? String(inputs.accent)
          : '#F59E0B';
      const position = String(node.params.position ?? 'bottom-left');
      const fontSize = Number(node.params.fontSize ?? 38);
      const scrimOpacity = Number(node.params.scrimOpacity ?? 55) / 100;

      const canvas = document.createElement('canvas');
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, src.width, src.height);

      // Measured contrast scrim
      if (scrimOpacity > 0) {
        if (position === 'top-left') {
          const scrim = ctx.createLinearGradient(0, 0, 0, src.height * 0.52);
          scrim.addColorStop(0, `rgba(9, 11, 16, ${scrimOpacity})`);
          scrim.addColorStop(1, 'rgba(9, 11, 16, 0)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, src.width, src.height);
        } else if (position === 'center') {
          ctx.fillStyle = `rgba(9, 11, 16, ${scrimOpacity * 0.65})`;
          ctx.fillRect(0, 0, src.width, src.height);
        } else {
          const scrim = ctx.createLinearGradient(0, src.height * 0.42, 0, src.height);
          scrim.addColorStop(0, 'rgba(9, 11, 16, 0)');
          scrim.addColorStop(1, `rgba(9, 11, 16, ${Math.min(0.88, scrimOpacity + 0.18)})`);
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, src.width, src.height);
        }
      }

      const scaleFactor = src.width / 800;
      const scaledFont = Math.round(fontSize * scaleFactor);
      const pad = Math.round(44 * scaleFactor);

      ctx.textBaseline = 'alphabetic';
      if (position === 'center') {
        ctx.textAlign = 'center';
        const cx = src.width / 2;
        const cy = src.height / 2;
        ctx.fillStyle = accent;
        ctx.fillRect(cx - 28 * scaleFactor, cy - scaledFont - 22 * scaleFactor, 56 * scaleFactor, 3 * scaleFactor);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = `700 ${scaledFont}px "Plus Jakarta Sans", "Noto Sans SC", sans-serif`;
        ctx.fillText(title, cx, cy);

        if (subtitle) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.font = `500 ${Math.round(14 * scaleFactor)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
          ctx.fillText(subtitle, cx, cy + 32 * scaleFactor);
        }
      } else if (position === 'top-left') {
        ctx.textAlign = 'left';
        ctx.fillStyle = accent;
        ctx.fillRect(pad, pad, 44 * scaleFactor, 4 * scaleFactor);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = `700 ${scaledFont}px "Plus Jakarta Sans", "Noto Sans SC", sans-serif`;
        ctx.fillText(title, pad, pad + scaledFont + 16 * scaleFactor);

        if (subtitle) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.font = `500 ${Math.round(13 * scaleFactor)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
          ctx.fillText(subtitle, pad, pad + scaledFont + 44 * scaleFactor);
        }
      } else {
        ctx.textAlign = 'left';
        const baseY = src.height - pad;
        if (subtitle) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
          ctx.font = `500 ${Math.round(13 * scaleFactor)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
          ctx.fillText(subtitle, pad, baseY);
        }
        const titleY = subtitle ? baseY - 26 * scaleFactor : baseY;
        ctx.fillStyle = '#F8FAFC';
        ctx.font = `700 ${scaledFont}px "Plus Jakarta Sans", "Noto Sans SC", sans-serif`;
        ctx.fillText(title, pad, titleY);

        ctx.fillStyle = accent;
        ctx.fillRect(
          pad,
          titleY - scaledFont - 12 * scaleFactor,
          52 * scaleFactor,
          4 * scaleFactor
        );
      }

      return {
        image: {
          kind: 'image',
          dataUrl: canvas.toDataURL('image/png'),
          width: src.width,
          height: src.height,
          label: `${title || '海报合成'}`,
        },
      };
    }

    case 'image_blend': {
      const base = inputs.base;
      const overlay = inputs.overlay;
      if (!isImagePayload(base) && !isImagePayload(overlay)) return { image: null };
      if (!isImagePayload(base)) return { image: overlay };
      if (!isImagePayload(overlay)) return { image: base };

      const [baseImg, overlayImg] = await Promise.all([
        loadHtmlImage(base.dataUrl),
        loadHtmlImage(overlay.dataUrl),
      ]);

      const mode = String(node.params.mode ?? 'screen') as GlobalCompositeOperation;
      const opacityVal =
        inputs.opacityIn !== undefined
          ? Number(inputs.opacityIn)
          : Number(node.params.opacity ?? 60);
      const alpha = Math.max(0, Math.min(1, opacityVal / 100));

      const canvas = document.createElement('canvas');
      canvas.width = base.width;
      canvas.height = base.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(baseImg, 0, 0, base.width, base.height);

      ctx.save();
      ctx.globalCompositeOperation = mode;
      ctx.globalAlpha = alpha;
      ctx.drawImage(overlayImg, 0, 0, base.width, base.height);
      ctx.restore();

      return {
        image: {
          kind: 'image',
          dataUrl: canvas.toDataURL('image/jpeg', 0.92),
          width: base.width,
          height: base.height,
          label: `混合 (${mode})`,
        },
      };
    }

    case 'resize_frame': {
      const src = inputs.image;
      if (!isImagePayload(src)) return { image: null };
      const img = await loadHtmlImage(src.dataUrl);

      const aspect = String(node.params.aspect ?? '4:3');
      const padding = Number(node.params.padding ?? 28);
      const frameColor =
        inputs.frameColor !== undefined && /^#/.test(String(inputs.frameColor))
          ? String(inputs.frameColor)
          : String(node.params.defaultFrameColor ?? '#161922');

      let outW = 880;
      let outH = 660;
      if (aspect === '16:9') {
        outW = 960;
        outH = 540;
      } else if (aspect === '1:1') {
        outW = 760;
        outH = 760;
      }

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = frameColor;
      ctx.fillRect(0, 0, outW, outH);

      const innerW = Math.max(40, outW - padding * 2);
      const innerH = Math.max(40, outH - padding * 2);

      // Center-crop cover fit into inner frame
      const srcRatio = img.naturalWidth / img.naturalHeight;
      const targetRatio = innerW / innerH;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;

      if (srcRatio > targetRatio) {
        sw = img.naturalHeight * targetRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / targetRatio;
        sy = (img.naturalHeight - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, padding, padding, innerW, innerH);

      if (padding > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(padding + 0.5, padding + 0.5, innerW - 1, innerH - 1);
      }

      return {
        image: {
          kind: 'image',
          dataUrl: canvas.toDataURL('image/png'),
          width: outW,
          height: outH,
          label: `${aspect} 画框成图`,
        },
      };
    }

    case 'image_preview': {
      const src = inputs.image;
      return { image: isImagePayload(src) ? src : null };
    }

    default:
      return {};
  }
}

export interface LiveExecutionCallbacks {
  onNodeStart?: (nodeId: string) => void;
  onNodeFinish?: (result: NodeExecutionResult) => void;
}

/**
 * Runs the full workflow graph in topological order, supporting both pure logic
 * and real HTML5 Canvas image pipelines.
 */
export async function executeWorkflowLive(
  graph: WorkflowGraph,
  callbacks: LiveExecutionCallbacks = {},
  stepDelayMs = 0
): Promise<Record<string, NodeExecutionResult>> {
  const { order, hasCycle } = topologicalSort(graph.nodes, graph.edges);
  if (hasCycle) {
    throw new Error('工作流存在循环依赖，无法执行');
  }

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const resultMap: Record<string, NodeExecutionResult> = {};

  for (const nodeId of order) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;

    callbacks.onNodeStart?.(nodeId);
    const start = performance.now();

    const incomingEdges = graph.edges.filter((e) => e.targetNodeId === nodeId);
    const resolvedInputs: Record<string, RuntimeValue> = {};
    for (const edge of incomingEdges) {
      const upstream = resultMap[edge.sourceNodeId];
      if (upstream && edge.sourcePortId in upstream.outputs) {
        resolvedInputs[edge.targetPortId] = upstream.outputs[edge.sourcePortId];
      }
    }

    try {
      const outputs = IMAGE_NODES.has(node.type)
        ? await evaluateImageNode(node, resolvedInputs)
        : evaluatePureNode(node, resolvedInputs);

      if (stepDelayMs > 0) {
        await new Promise((r) => setTimeout(r, stepDelayMs));
      }

      const durationMs = Math.max(1, Math.round(performance.now() - start));
      const result: NodeExecutionResult = {
        nodeId,
        status: node.bypassed ? 'bypassed' : 'completed',
        outputs,
        durationMs,
        updatedAt: Date.now(),
      };
      resultMap[nodeId] = result;
      callbacks.onNodeFinish?.(result);
    } catch (err) {
      const durationMs = Math.max(1, Math.round(performance.now() - start));
      const result: NodeExecutionResult = {
        nodeId,
        status: 'error',
        outputs: {},
        durationMs,
        error: err instanceof Error ? err.message : '节点执行失败',
        updatedAt: Date.now(),
      };
      resultMap[nodeId] = result;
      callbacks.onNodeFinish?.(result);
    }
  }

  return resultMap;
}
