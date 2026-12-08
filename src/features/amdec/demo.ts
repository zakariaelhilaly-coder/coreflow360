import { emptyContent, type Content, type Grid, type Library, type References, type StudyDetails } from './model'

const uuid = (n: number) => '38000000-0000-4000-8000-' + n.toString(16).padStart(12, '0')
export const demoActors = ['Nadia Benali', 'Yassine Idrissi', 'Salma Mansouri']
export const demoReferences: References = {
  operations: [
    { id: uuid(1), label: '10 · Réception des ébauches', kind: 'stockage' },
    { id: uuid(2), label: '20 · Tournage du corps', kind: 'operation' },
    { id: uuid(3), label: '30 · Contrôle du diamètre', kind: 'controle' },
    { id: uuid(5), label: '40 · Lavage et séchage', kind: 'operation' },
    { id: uuid(6), label: '50 · Libération du lot', kind: 'debut_fin' },
  ],
  edges: [
    { id: uuid(10), source: uuid(1), target: uuid(2) },
    { id: uuid(11), source: uuid(2), target: uuid(3) },
    { id: uuid(12), source: uuid(3), target: uuid(5) },
    { id: uuid(13), source: uuid(5), target: uuid(6) },
  ],
  characteristics: [{ id: uuid(4), label: 'CC-01 · Ø 24 ± 0,03 mm' }],
}

const content: Content = {
  ...emptyContent('Du lot d’ébauches à la libération du corps de vanne hydraulique.'),
  objective: 'Prévenir une perte d’étanchéité en maîtrisant le diamètre du siège.',
  team: 'Nadia Benali · Méthodes / Yassine Idrissi · Qualité / Salma Mansouri · Qualité',
  structure: [
    { id: uuid(20), title: 'Tournage du corps', parent: null, operation: uuid(2), category: '' as const },
    { id: uuid(21), title: 'Outil de finition', parent: uuid(20), operation: uuid(2), category: 'Machine' as const },
  ],
  functions: [{ id: uuid(30), title: 'Usiner le siège', structure: uuid(21), requirement: 'Tenir Ø 24 ± 0,03 mm', characteristic: uuid(4) }],
  risks: [{ id: uuid(40), fn: uuid(30), mode: 'Diamètre hors tolérance', effect: 'Fuite hydraulique',
    cause: 'Usure de la plaquette', prevention: 'Remplacement systématique à 300 pièces',
    detection: 'Contrôle au tampon après réglage', ratings: { s: 8, o: 4, d: 5 }, grid: null, source: null }],
  actions: [{ id: uuid(50), risk: uuid(40), description: 'Vérifier la dérive après 200 pièces', kind: 'detection' as const,
    owner: demoActors[0], due: '2027-01-15', evidence: '', state: 'open' as const, residual: null }],
}

const simulatedGridId=uuid(90)
const cases=['Rayure du siège','Particules après lavage','Lot mal identifié','Plan de joint déformé']
for(const [index,mode] of cases.entries()){
  const operation=[2,5,6,3][index]
  content.structure.push({id:uuid(100+index),title:['Montage','Lavage','Étiquetage','Contrôle final'][index],
    parent:uuid(20),operation:uuid(operation),category:['Méthode','Matière','Main-d’œuvre','Machine'][index] as Content['structure'][number]['category']})
  content.functions.push({id:uuid(110+index),title:['Maintenir le siège','Éliminer les résidus','Tracer le lot','Mesurer la géométrie'][index],
    structure:uuid(100+index),requirement:['Surface sans rayure','Propreté ≤ 1 mg','Identifiant de lot lisible','Planéité ≤ 0,05 mm'][index],characteristic:null})
  content.risks.push({id:uuid(120+index),fn:uuid(110+index),mode,effect:['Fuite','Contamination','Perte de traçabilité','Mauvais assemblage'][index],
    cause:['Serrage','Filtre obstrué','Erreur d’étiquetage','Dérive de l’outil'][index],prevention:'Contrôle du réglage en début de lot',
    detection:'Inspection sur échantillon',ratings:{s:7-index,o:3+index,d:4},grid:simulatedGridId,source:null})
}
content.actions.push(
  {id:uuid(150),risk:uuid(120),description:'Valider la pression de serrage',kind:'prevention',owner:demoActors[1],due:'2026-11-12',
    evidence:'',state:'progress',residual:{s:7,o:2,d:3}},
  {id:uuid(151),risk:uuid(121),description:'Remplacer le filtre de lavage',kind:'prevention',owner:demoActors[2],due:'2026-11-20',
    evidence:'PV-26 · Résultat conforme',state:'closed',residual:{s:6,o:1,d:2}},
)
const demoHistory=(date:string)=>[
  {action:'submit' as const,actor:demoActors[0],date},
  {action:'verify' as const,actor:demoActors[1],date},
  {action:'approve' as const,actor:demoActors[2],date},
  {action:'publish' as const,actor:demoActors[2],date},
]
export const demoStudies: StudyDetails[] = [
  { id: uuid(60), title: 'Corps de vanne hydraulique', type: 'PFMEA',
    versions: [{ id: uuid(61), number: 1, status: 'brouillon', content, author: demoActors[0], history: [] }] },
  { id: uuid(62), title: 'Étanchéité du siège de vanne', type: 'DFMEA',
    versions: [{ id: uuid(63), number: 1, status: 'brouillon', content: {
      ...emptyContent('Siège de la vanne et interface avec le joint.'), objective: 'Prévenir les fuites.',
    }, author: demoActors[0], history: [] }] },
]
demoStudies.push(
  {id:uuid(200),title:'Contrôle final · lot V-024',type:'PFMEA',versions:[{
    id:uuid(201),number:1,status:'publie',author:demoActors[0],verifier:demoActors[1],approver:demoActors[2],
    content:{...content,scope:'Libération du lot de recette V-024',actions:content.actions.filter(action=>action.state==='closed')},
    history:demoHistory('2026-12-07T09:30:00Z'),
  }]},
  {id:uuid(202),title:'Assemblage du joint de siège',type:'DFMEA',versions:[{
    id:uuid(203),number:1,status:'verification',author:demoActors[0],verifier:demoActors[1],
    content:{...content,scope:'Interface joint et corps',structure:content.structure.map(row=>({...row,operation:null})),actions:[]},
    history:demoHistory('2026-12-08T08:10:00Z').slice(0,2),
  }]},
)
export const demoLibrary: Library[] = [{
  id: uuid(70), title: 'Usure d’outil de tournage', revision: 1, content: content.risks[0], kind: 'risk',
}]
export const demoGrids: Grid[] = [{
  id:simulatedGridId,version:1,status:'validated',data:{format:'action-priority-v1',source:'Démonstration non normative',
    entries:Array.from({length:1000},(_,index)=>({s:Math.floor(index/100)+1,o:Math.floor(index/10)%10+1,
      d:index%10+1,ap:Math.floor(index/100)>5?'H':Math.floor(index/100)>3?'M':'L'}))},
}]
