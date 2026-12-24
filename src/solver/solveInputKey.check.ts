import { solveInputKey } from './solveInputKey';
import type { SystemSourceGraph } from '../systems/systemGraph';

const check = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
  console.log(`✅ ${message}`);
};
const graph: SystemSourceGraph = {
  nodes: [
    { id: 'a', position: { x: 0, y: 0 }, data: { kind: 'material', materialId: 'Water' } },
    { id: 'b', position: { x: 10, y: 0 }, data: { kind: 'material', materialId: 'Steam' } },
    { id: 'system', position: { x: 20, y: 0 }, data: {
      kind: 'system', name: 'Original', foldNameMode: 'default',
      systemOrigin: { source: 'builtin', templateId: 'test', baselineRevision: 'same', nameMode: 'default' },
      implementation: { nodes: [], edges: [], ports: [
        { id: 'port', materialNodeId: 'a', direction: 'input', position: { x: 0, y: 0 } },
      ] },
    } },
  ],
  edges: [{ id: 'edge', source: 'a', target: 'b', data: { label: '1 kg', rate: 1, priority: 5 } }],
};
const original = solveInputKey(graph);
const changed = () => structuredClone(graph);
const label = changed(); label.edges[0].data!.label = '1000 g';
check(solveInputKey(label) === original, 'edge display labels do not invalidate a calculation');
const rate = changed(); rate.edges[0].data!.rate = 2;
check(solveInputKey(rate) !== original, 'real edge rates still invalidate a calculation');
const priority = changed(); priority.edges[0].data!.priority = 6;
check(solveInputKey(priority) !== original, 'edge allocation priorities still invalidate a calculation');
const display = changed();
display.nodes[0].position.x = 123;
const system = display.nodes[2].data;
if (system.kind !== 'system') throw new Error('Expected a system');
system.name = 'Renamed'; system.foldNameMode = 'custom';
system.canvasHiddenNodeIds = ['inside']; system.systemOrigin!.nameMode = 'custom';
system.implementation.ports[0].position.x = 456;
check(solveInputKey(display) === original, 'system names, visibility, node and port layout are display-only');
const stock = changed();
if (stock.nodes[0].data.kind === 'material') stock.nodes[0].data.stockAmount = 4000;
check(solveInputKey(stock) === original, 'material stock amount (display-only runway) does not invalidate a calculation');
const policy = changed();
if (policy.nodes[0].data.kind === 'material') policy.nodes[0].data.surplusPolicy = 'hold';
check(solveInputKey(policy) !== original, 'material surplus policy remains part of the input key');
const ownership = changed();
const owner = ownership.nodes[2].data;
if (owner.kind !== 'system') throw new Error('Expected a system');
owner.implementation.nodes.push(ownership.nodes.shift()!);
check(solveInputKey(ownership) !== original, 'moving an entity into a system still invalidates the snapshot');
