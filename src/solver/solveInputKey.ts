import type { SystemSourceGraph } from '../systems/systemGraph';

/**
 * Version the authored model, not selection or layout. Keep system ownership in
 * the key: an older worker must not undo a fold/unfold even when its equations
 * happen to be equivalent. Solver publication is handled separately by store.
 */
export function solveInputKey(graph: SystemSourceGraph): string {
  const systemSettings = (data: Extract<SystemSourceGraph['nodes'][number]['data'], { kind: 'system' }>) => {
    const { name: _name, foldNameMode: _foldNameMode, canvasHiddenNodeIds: _hidden,
      systemOrigin, ...settings } = data;
    const { nameMode: _nameMode, ...origin } = systemOrigin ?? {};
    return { ...settings, ...(systemOrigin ? { systemOrigin: origin } : {}) };
  };
  const materialSettings = (data: Extract<SystemSourceGraph['nodes'][number]['data'], { kind: 'material' }>) => {
    const { stockAmount: _stockAmount, ...settings } = data;
    return settings;
  };
  const model = (scope: SystemSourceGraph): unknown => ({
    nodes: scope.nodes.map((node) => ({
      id: node.id,
      data: node.data.kind === 'system'
        ? {
          ...systemSettings(node.data),
          implementation: {
            graph: model(node.data.implementation),
            ports: node.data.implementation.ports.map(({ position: _position, ...port }) => port),
          },
        }
        : node.data.kind === 'material' ? materialSettings(node.data) : node.data,
    })).sort((a, b) => a.id.localeCompare(b.id)),
    edges: scope.edges.map((edge) => {
      const { label: _displayLabel, ...data } = edge.data ?? {};
      return {
        id: edge.id, source: edge.source, target: edge.target,
        sourceHandle: edge.sourceHandle, targetHandle: edge.targetHandle, data,
      };
    }).sort((a, b) => a.id.localeCompare(b.id)),
  });
  return JSON.stringify(model(graph));
}
