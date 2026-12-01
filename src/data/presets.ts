import type { WorkflowGraph } from '../types/workflow';

export interface WorkflowPreset {
  id: string;
  label: string;
  description: string;
  graph: WorkflowGraph;
}

export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'poster-pipeline',
    label: '视觉海报流水线',
    description: '串联图像源、色彩调色、动态标题与调色板，实时合成海报与元数据。',
    graph: {
      id: 'poster-pipeline',
      name: '视觉海报流水线',
      nodes: [
        {
          id: 'n-source',
          type: 'image_source',
          x: 40,
          y: 40,
          params: { preset: 'architecture', customDataUrl: '' },
        },
        {
          id: 'n-contrast',
          type: 'number_slider',
          x: 40,
          y: 432,
          params: { value: 118, min: 50, max: 200 },
        },
        {
          id: 'n-title',
          type: 'text_input',
          x: 40,
          y: 626,
          params: { value: '光影与混凝土诗学' },
        },
        {
          id: 'n-grade',
          type: 'color_grade',
          x: 360,
          y: 40,
          params: {
            brightness: 106,
            contrast: 118,
            saturation: 114,
            hue: 0,
            sepia: 8,
            blur: 0,
          },
        },
        {
          id: 'n-palette',
          type: 'color_palette',
          x: 360,
          y: 454,
          params: { baseColor: '#F59E0B', harmony: 'complementary' },
        },
        {
          id: 'n-overlay',
          type: 'text_overlay',
          x: 696,
          y: 40,
          params: {
            fallbackTitle: '光影与混凝土诗学',
            subtitle: 'FLOWDECK EDITORIAL EDITION · 01',
            position: 'bottom-left',
            fontSize: 40,
            scrimOpacity: 60,
          },
        },
        {
          id: 'n-json',
          type: 'json_builder',
          x: 696,
          y: 472,
          params: { tag: 'poster-v1' },
        },
        {
          id: 'n-preview',
          type: 'image_preview',
          x: 1036,
          y: 40,
          params: { filename: 'flowdeck-poster-01.png' },
        },
        {
          id: 'n-inspector',
          type: 'data_inspector',
          x: 1036,
          y: 432,
          params: { format: 'pretty' },
        },
      ],
      edges: [
        {
          id: 'e-src-grade',
          sourceNodeId: 'n-source',
          sourcePortId: 'image',
          targetNodeId: 'n-grade',
          targetPortId: 'image',
        },
        {
          id: 'e-num-grade',
          sourceNodeId: 'n-contrast',
          sourcePortId: 'value',
          targetNodeId: 'n-grade',
          targetPortId: 'contrastIn',
        },
        {
          id: 'e-grade-overlay',
          sourceNodeId: 'n-grade',
          sourcePortId: 'image',
          targetNodeId: 'n-overlay',
          targetPortId: 'image',
        },
        {
          id: 'e-title-overlay',
          sourceNodeId: 'n-title',
          sourcePortId: 'text',
          targetNodeId: 'n-overlay',
          targetPortId: 'title',
        },
        {
          id: 'e-palette-overlay',
          sourceNodeId: 'n-palette',
          sourcePortId: 'color',
          targetNodeId: 'n-overlay',
          targetPortId: 'accent',
        },
        {
          id: 'e-overlay-preview',
          sourceNodeId: 'n-overlay',
          sourcePortId: 'image',
          targetNodeId: 'n-preview',
          targetPortId: 'image',
        },
        {
          id: 'e-title-json',
          sourceNodeId: 'n-title',
          sourcePortId: 'text',
          targetNodeId: 'n-json',
          targetPortId: 'title',
        },
        {
          id: 'e-num-json',
          sourceNodeId: 'n-contrast',
          sourcePortId: 'value',
          targetNodeId: 'n-json',
          targetPortId: 'metric',
        },
        {
          id: 'e-palette-json',
          sourceNodeId: 'n-palette',
          sourcePortId: 'palette',
          targetNodeId: 'n-json',
          targetPortId: 'meta',
        },
        {
          id: 'e-json-inspector',
          sourceNodeId: 'n-json',
          sourcePortId: 'json',
          targetNodeId: 'n-inspector',
          targetPortId: 'input',
        },
      ],
    },
  },
  {
    id: 'blend-studio',
    label: '双图混合编排',
    description: '将建筑与金属质感双路图像混合叠层，并装裱为画廊画框成图。',
    graph: {
      id: 'blend-studio',
      name: '双图混合编排',
      nodes: [
        {
          id: 'b-src-1',
          type: 'image_source',
          x: 40,
          y: 40,
          params: { preset: 'botanical', customDataUrl: '' },
        },
        {
          id: 'b-src-2',
          type: 'image_source',
          x: 40,
          y: 432,
          params: { preset: 'obsidian', customDataUrl: '' },
        },
        {
          id: 'b-opacity',
          type: 'number_slider',
          x: 372,
          y: 40,
          params: { value: 58, min: 0, max: 100 },
        },
        {
          id: 'b-blend',
          type: 'image_blend',
          x: 372,
          y: 238,
          params: { mode: 'screen', opacity: 58 },
        },
        {
          id: 'b-color',
          type: 'color_palette',
          x: 372,
          y: 572,
          params: { baseColor: '#1E2430', harmony: 'monochrome' },
        },
        {
          id: 'b-frame',
          type: 'resize_frame',
          x: 704,
          y: 238,
          params: { aspect: '4:3', padding: 32, defaultFrameColor: '#1E2430' },
        },
        {
          id: 'b-preview',
          type: 'image_preview',
          x: 1036,
          y: 204,
          params: { filename: 'flowdeck-blend-studio.png' },
        },
      ],
      edges: [
        {
          id: 'be-1',
          sourceNodeId: 'b-src-1',
          sourcePortId: 'image',
          targetNodeId: 'b-blend',
          targetPortId: 'base',
        },
        {
          id: 'be-2',
          sourceNodeId: 'b-src-2',
          sourcePortId: 'image',
          targetNodeId: 'b-blend',
          targetPortId: 'overlay',
        },
        {
          id: 'be-3',
          sourceNodeId: 'b-opacity',
          sourcePortId: 'value',
          targetNodeId: 'b-blend',
          targetPortId: 'opacityIn',
        },
        {
          id: 'be-4',
          sourceNodeId: 'b-blend',
          sourcePortId: 'image',
          targetNodeId: 'b-frame',
          targetPortId: 'image',
        },
        {
          id: 'be-5',
          sourceNodeId: 'b-color',
          sourcePortId: 'color',
          targetNodeId: 'b-frame',
          targetPortId: 'frameColor',
        },
        {
          id: 'be-6',
          sourceNodeId: 'b-frame',
          sourcePortId: 'image',
          targetNodeId: 'b-preview',
          targetPortId: 'image',
        },
      ],
    },
  },
  {
    id: 'data-automation',
    label: '数据文案流',
    description: '结合数值公式、条件路由、模板拼接与 JSON 封装构建纯逻辑编排流。',
    graph: {
      id: 'data-automation',
      name: '数据文案流',
      nodes: [
        {
          id: 'd-text',
          type: 'text_input',
          x: 52,
          y: 52,
          params: { value: '季度视觉资产巡检报告' },
        },
        {
          id: 'd-num-a',
          type: 'number_slider',
          x: 52,
          y: 296,
          params: { value: 42, min: 0, max: 200 },
        },
        {
          id: 'd-num-b',
          type: 'number_slider',
          x: 52,
          y: 494,
          params: { value: 3, min: 1, max: 10 },
        },
        {
          id: 'd-merge',
          type: 'template_merge',
          x: 376,
          y: 52,
          params: { template: '{{a}} · 综合指数 {{b}}' },
        },
        {
          id: 'd-math',
          type: 'math_operation',
          x: 376,
          y: 320,
          params: { operator: 'multiply', fallbackB: 3 },
        },
        {
          id: 'd-transform',
          type: 'text_transform',
          x: 704,
          y: 52,
          params: { mode: 'bracket' },
        },
        {
          id: 'd-json',
          type: 'json_builder',
          x: 704,
          y: 320,
          params: { tag: 'ops-pipeline-q4' },
        },
        {
          id: 'd-inspector',
          type: 'data_inspector',
          x: 1036,
          y: 176,
          params: { format: 'pretty' },
        },
      ],
      edges: [
        {
          id: 'de-1',
          sourceNodeId: 'd-num-a',
          sourcePortId: 'value',
          targetNodeId: 'd-math',
          targetPortId: 'a',
        },
        {
          id: 'de-2',
          sourceNodeId: 'd-num-b',
          sourcePortId: 'value',
          targetNodeId: 'd-math',
          targetPortId: 'b',
        },
        {
          id: 'de-3',
          sourceNodeId: 'd-text',
          sourcePortId: 'text',
          targetNodeId: 'd-merge',
          targetPortId: 'a',
        },
        {
          id: 'de-4',
          sourceNodeId: 'd-math',
          sourcePortId: 'result',
          targetNodeId: 'd-merge',
          targetPortId: 'b',
        },
        {
          id: 'de-5',
          sourceNodeId: 'd-merge',
          sourcePortId: 'text',
          targetNodeId: 'd-transform',
          targetPortId: 'text',
        },
        {
          id: 'de-6',
          sourceNodeId: 'd-transform',
          sourcePortId: 'text',
          targetNodeId: 'd-json',
          targetPortId: 'title',
        },
        {
          id: 'de-7',
          sourceNodeId: 'd-math',
          sourcePortId: 'result',
          targetNodeId: 'd-json',
          targetPortId: 'metric',
        },
        {
          id: 'de-8',
          sourceNodeId: 'd-json',
          sourcePortId: 'json',
          targetNodeId: 'd-inspector',
          targetPortId: 'input',
        },
      ],
    },
  },
];

export function cloneGraph(graph: WorkflowGraph): WorkflowGraph {
  return {
    id: graph.id,
    name: graph.name,
    nodes: graph.nodes.map((n) => ({
      ...n,
      params: { ...n.params },
    })),
    edges: graph.edges.map((e) => ({ ...e })),
  };
}

export function createEmptyGraph(): WorkflowGraph {
  return {
    id: `custom-${Date.now()}`,
    name: '未命名空白画布',
    nodes: [],
    edges: [],
  };
}
