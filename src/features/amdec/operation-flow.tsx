import { useMemo } from 'react'
import { Background, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, type Node, type NodeProps, type Edge as FlowEdge } from '@xyflow/react'
import { ArrowRightLeft, Boxes, ClipboardCheck, Cog, Diamond, PackageCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { References } from './model'
import '@xyflow/react/dist/style.css'

const kinds = {
  operation: [Cog,'Opération','Operation'], controle: [ClipboardCheck,'Contrôle','Inspection'],
  stockage: [Boxes,'Stockage','Storage'], transport: [ArrowRightLeft,'Transport','Transport'],
  decision: [Diamond,'Décision','Decision'], debut_fin: [PackageCheck,'Début / fin','Start / end'],
} as const

type OperationNode = Node<{label:string; kind:string; index:number; categories:string[]},'operation'>
function OperationNodeCard({data}:NodeProps<OperationNode>) {
  const {i18n}=useTranslation()
  const en=i18n.language.startsWith('en')
  const [Icon,fr,english]=kinds[data.kind as keyof typeof kinds]??kinds.operation
  return <div className={'am-operation-node '+data.kind}>
    <Handle type="target" position={Position.Top}/>
    <div><span><Icon size={17}/></span><small>{String(data.index+1).padStart(2,'0')} · {en?english:fr}</small></div>
    <strong>{data.label}</strong>
    {!!data.categories.length&&<div className="am-category-badges">{data.categories.map(category=><span key={category}>{category}</span>)}</div>}
    <Handle type="source" position={Position.Bottom}/>
  </div>
}
const nodeTypes={operation:OperationNodeCard}

export function OperationFlow({ references, onSelect, categories = {} }: { references: References; onSelect: (id: string) => void; categories?:Record<string,string[]> }) {
  const nodes = useMemo<OperationNode[]>(()=>references.operations.map((operation, index) => ({
    id: operation.id, type:'operation', position: { x: index%2*275, y: index*112 },
    data: { label: operation.label,kind:operation.kind,index,categories:categories[operation.id]??[] },
    draggable: false,
  })),[references,categories])
  const edges = useMemo<FlowEdge[]>(()=>references.edges.map(edge => ({
    ...edge, type:'smoothstep', style:{stroke:'#4f7ea1',strokeWidth:1.8},markerEnd:{type:MarkerType.ArrowClosed,color:'#4f7ea1'},
  })),[references])
  return <div className="am-flow">
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{padding:.2}}
      onNodeClick={(_, node) => onSelect(node.id)} minZoom={0.25} nodesConnectable={false} nodesDraggable={false} deleteKeyCode={null}>
      <Background color="#bccfd0"/><Controls showInteractive={false}/><MiniMap pannable zoomable nodeColor="#a7cdd0"/>
    </ReactFlow>
  </div>
}
