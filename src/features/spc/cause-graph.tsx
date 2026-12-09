import { Background, ReactFlow, type Node, type Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'

export function CauseGraph({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) {
  return <div className="spc-graph"><ReactFlow nodes={nodes} edges={edges} fitView nodesDraggable={false} nodesConnectable={false}>
    <Background />
  </ReactFlow></div>
}
