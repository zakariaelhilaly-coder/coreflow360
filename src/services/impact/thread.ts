import { z } from 'zod'
import type { Snapshot } from '@/services/coherence/contracts'

export function explore(snapshot: Snapshot, root: string) {
  const nodesById = new Map(snapshot.nodes.map(node => [node.id, node]))
  const adjacency = new Map<string, Set<string>>()
  const visitEdge = (source: string, target: string) => {
    const adjacent = adjacency.get(source) ?? new Set<string>()
    adjacent.add(target)
    adjacency.set(source, adjacent)
  }
  snapshot.edges.forEach(({ from, to }) => { visitEdge(from, to); visitEdge(to, from) })
  const depth = new Map([[root, 0]])
  const pending = [root]
  for (const id of pending) {
    for (const neighbour of adjacency.get(id) ?? []) {
      if (depth.has(neighbour)) continue
      const node = nodesById.get(neighbour)
      if (!node || (nodesById.get(root)?.kind === 'revision' && node.kind === 'revision')) continue
      const current = nodesById.get(id)?.kind
      if (id !== root && current === 'instrument' && node.kind !== 'calibration') continue
      if (id !== root && current === 'operation' && !['flow', 'operation'].includes(node.kind)) continue
      depth.set(neighbour, depth.get(id)! + 1)
      // Shared project, equipment and locations are leaves when exploring an exact revision.
      if (['project', 'characteristic', 'station', 'calibration', 'flow'].includes(node.kind)) continue
      pending.push(neighbour)
    }
  }
  return { nodes: snapshot.nodes.filter(node => depth.has(node.id)), depth,
    edges: snapshot.edges.filter(edge => depth.has(edge.from) && depth.has(edge.to)) }
}

export const scenarioSchema = z.enum(['tolerance', 'method', 'instrument', 'revision', 'operation', 'station'])
export type Scenario = z.infer<typeof scenarioSchema>
const affectedKinds: Record<Scenario, string[]> = {
  tolerance: ['risk', 'control', 'line', 'study', 'configuration', 'evidence'],
  method: ['control', 'line', 'study', 'configuration'],
  instrument: ['instrument', 'calibration', 'line', 'study', 'configuration'],
  revision: ['risk', 'control', 'line', 'study', 'configuration', 'evidence'],
  operation: ['flow', 'operation', 'station', 'risk', 'control', 'line', 'configuration'],
  station: ['station', 'line', 'configuration'],
}

export function simulate(snapshot: Snapshot, root: string, scenario: Scenario) {
  const possible = affectedKinds[scenarioSchema.parse(scenario)]
  const { nodes, depth } = explore(snapshot, root)
  return nodes.filter(node => node.id !== root && possible.includes(node.kind)).map(node => ({
    node, relation: depth.get(node.id) === 1 ? 'direct' : 'indirect',
    proposed: ['instrument', 'calibration', 'station'].includes(node.kind) ? 'verify' : 'review',
  }))
}
