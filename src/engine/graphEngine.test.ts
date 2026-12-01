import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canConnectPorts,
  computeAutoLayout,
  computeColorHarmony,
  createHistoryState,
  executeGraphPure,
  extractJsonPath,
  isPortTypeCompatible,
  pushHistory,
  redoHistory,
  topologicalSort,
  undoHistory,
  wouldCreateCycle,
} from './graphEngine';
import { WORKFLOW_PRESETS } from '../data/presets';
import type { WorkflowGraph } from '../types/workflow';

test('port type compatibility allows exact match, ANY wildcard, and NUMBER->TEXT coercion', () => {
  assert.equal(isPortTypeCompatible('IMAGE', 'IMAGE'), true);
  assert.equal(isPortTypeCompatible('TEXT', 'ANY'), true);
  assert.equal(isPortTypeCompatible('ANY', 'COLOR'), true);
  assert.equal(isPortTypeCompatible('NUMBER', 'TEXT'), true);
  assert.equal(isPortTypeCompatible('IMAGE', 'NUMBER'), false);
  assert.equal(isPortTypeCompatible('COLOR', 'IMAGE'), false);
});

test('cycle detection prevents self loops and indirect cycles', () => {
  const nodes = [
    { id: 'a', type: 'number_slider', x: 0, y: 0, params: {} },
    { id: 'b', type: 'math_operation', x: 200, y: 0, params: {} },
    { id: 'c', type: 'math_operation', x: 400, y: 0, params: {} },
  ];
  const edges = [
    { id: 'e1', sourceNodeId: 'a', sourcePortId: 'value', targetNodeId: 'b', targetPortId: 'a' },
    { id: 'e2', sourceNodeId: 'b', sourcePortId: 'result', targetNodeId: 'c', targetPortId: 'a' },
  ];

  assert.equal(wouldCreateCycle(nodes, edges, 'a', 'a'), true);
  assert.equal(wouldCreateCycle(nodes, edges, 'c', 'a'), true);
  assert.equal(wouldCreateCycle(nodes, edges, 'c', 'b'), true);
  assert.equal(wouldCreateCycle(nodes, edges, 'a', 'c'), false);
});

test('canConnectPorts validates types, duplicates, and cycles', () => {
  const graph: WorkflowGraph = {
    id: 'test',
    name: 'Test',
    nodes: [
      { id: 'n1', type: 'text_input', x: 0, y: 0, params: { value: 'hello' } },
      { id: 'n2', type: 'text_transform', x: 300, y: 0, params: { mode: 'upper' } },
      { id: 'n3', type: 'math_operation', x: 300, y: 200, params: { operator: 'add' } },
    ],
    edges: [
      {
        id: 'e1',
        sourceNodeId: 'n1',
        sourcePortId: 'text',
        targetNodeId: 'n2',
        targetPortId: 'text',
      },
    ],
  };

  // Duplicate edge rejected
  assert.equal(canConnectPorts(graph, 'n1', 'text', 'n2', 'text').valid, false);
  // Incompatible TEXT -> NUMBER rejected
  assert.equal(canConnectPorts(graph, 'n1', 'text', 'n3', 'a').valid, false);
  // Valid NUMBER -> TEXT allowed
  assert.equal(canConnectPorts(graph, 'n3', 'result', 'n2', 'text').valid, true);
});

test('topologicalSort produces valid execution order for preset workflows', () => {
  for (const preset of WORKFLOW_PRESETS) {
    const { order, hasCycle } = topologicalSort(preset.graph.nodes, preset.graph.edges);
    assert.equal(hasCycle, false, `Preset ${preset.id} should be acyclic`);
    assert.equal(order.length, preset.graph.nodes.length);

    const pos = new Map(order.map((id, idx) => [id, idx]));
    for (const edge of preset.graph.edges) {
      assert.ok(
        pos.get(edge.sourceNodeId)! < pos.get(edge.targetNodeId)!,
        `Source ${edge.sourceNodeId} must execute before target ${edge.targetNodeId}`
      );
    }
  }
});

test('computeAutoLayout arranges nodes by topological depth without vertical collisions', () => {
  const dataPreset = WORKFLOW_PRESETS.find((p) => p.id === 'data-automation')!;
  const laidOut = computeAutoLayout(dataPreset.graph.nodes, dataPreset.graph.edges);
  const byId = new Map(laidOut.map((n) => [n.id, n]));

  // Downstream nodes must sit strictly to the right of upstream nodes
  for (const edge of dataPreset.graph.edges) {
    const src = byId.get(edge.sourceNodeId)!;
    const dst = byId.get(edge.targetNodeId)!;
    assert.ok(src.x < dst.x, `Expected ${src.id} (x=${src.x}) < ${dst.id} (x=${dst.x})`);
  }

  // No two nodes share the exact same coordinates
  const coords = new Set(laidOut.map((n) => `${n.x},${n.y}`));
  assert.equal(coords.size, laidOut.length);
});

test('executeGraphPure evaluates data-automation preset end-to-end', () => {
  const dataPreset = WORKFLOW_PRESETS.find((p) => p.id === 'data-automation')!;
  const results = executeGraphPure(dataPreset.graph);

  assert.equal(results['d-math'].result, 126);
  assert.equal(results['d-merge'].text, '季度视觉资产巡检报告 · 综合指数 126');
  assert.equal(results['d-transform'].text, '「季度视觉资产巡检报告 · 综合指数 126」');

  const inspectorOut = results['d-inspector'].preview as Record<string, unknown>;
  assert.equal(inspectorOut.tag, 'ops-pipeline-q4');
  assert.equal(inspectorOut.metric, 126);
  assert.equal(inspectorOut.title, '「季度视觉资产巡检报告 · 综合指数 126」');
});

test('bypassed nodes pass through upstream value without transformation', () => {
  const graph: WorkflowGraph = {
    id: 'bypass-test',
    name: 'Bypass',
    nodes: [
      { id: 't1', type: 'text_input', x: 0, y: 0, params: { value: 'hello' } },
      {
        id: 't2',
        type: 'text_transform',
        x: 300,
        y: 0,
        params: { mode: 'upper' },
        bypassed: true,
      },
      { id: 't3', type: 'data_inspector', x: 600, y: 0, params: {} },
    ],
    edges: [
      { id: 'e1', sourceNodeId: 't1', sourcePortId: 'text', targetNodeId: 't2', targetPortId: 'text' },
      { id: 'e2', sourceNodeId: 't2', sourcePortId: 'text', targetNodeId: 't3', targetPortId: 'input' },
    ],
  };

  const results = executeGraphPure(graph);
  assert.equal(results['t3'].preview, 'hello');
});

test('color harmony and JSON path extraction handle valid and edge inputs', () => {
  const palette = computeColorHarmony('#F59E0B', 'triad');
  assert.equal(palette.length, 4);
  for (const color of palette) {
    assert.match(color, /^#[0-9A-F]{6}$/);
  }

  const sample = { meta: { colors: ['#111111', '#222222'], title: 'FlowDeck' } };
  assert.equal(extractJsonPath(sample, 'meta.colors.1'), '#222222');
  assert.equal(extractJsonPath(sample, 'meta.title'), 'FlowDeck');
  assert.equal(extractJsonPath(sample, 'meta.missing'), '');
});

test('history stack supports push, undo, redo, and future truncation', () => {
  let state = createHistoryState(1);
  state = pushHistory(state, 2);
  state = pushHistory(state, 3);
  assert.equal(state.present, 3);

  state = undoHistory(state);
  assert.equal(state.present, 2);
  assert.deepEqual(state.future, [3]);

  state = redoHistory(state);
  assert.equal(state.present, 3);

  state = undoHistory(state);
  state = pushHistory(state, 99);
  assert.equal(state.present, 99);
  assert.deepEqual(state.future, []);
});
