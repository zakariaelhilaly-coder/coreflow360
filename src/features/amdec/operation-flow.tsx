import { Background, Controls, MarkerType, ReactFlow, type Node, type Edge as FlowEdge } from '@xyflow/react'
import type { References } from './model'
import '@xyflow/react/dist/style.css'

export function OperationFlow({ references, onSelect }: { references: References; onSelect: (id: string) => void }) {
  const nodes: Node[] = references.operations.map((operation, index) => ({
    id: operation.id, position: { x: 40, y: index * 95 },
    data: { label: operation.label }, className: 'am-flow-node',
    draggable: false,
  }))
  const edges: FlowEdge[] = references.edges.map(edge => ({
    ...edge, markerEnd: { type: MarkerType.ArrowClosed },
  }))
  return <div className="am-flow">
    <ReactFlow nodes={nodes} edges={edges} fitView onNodeClick={(_, node) => onSelect(node.id)}
      minZoom={0.35} nodesConnectable={false} nodesDraggable={false} deleteKeyCode={null}>
      <Background /><Controls showInteractive={false} />
    </ReactFlow>
  </div>
}
