// NIST/SEMATECH handbook, Shewhart X-bar and R charts, subgroup sizes 2–10.
const factors: Record<number, readonly [number,number,number]> = {
  2:[1.880,0,3.267],3:[1.023,0,2.574],4:[.729,0,2.282],5:[.577,0,2.114],
  6:[.483,0,2.004],7:[.419,.076,1.924],8:[.373,.136,1.864],9:[.337,.184,1.816],10:[.308,.223,1.777],
}
export function controlLimits(points:{mean:number;range:number}[], repetitions:number) {
  const row=factors[repetitions]
  if (!row || points.length < 2) return null
  const [a2,d3,d4]=row
  const means=points.reduce((sum,item)=>sum+item.mean,0)/points.length
  const ranges=points.reduce((sum,item)=>sum+item.range,0)/points.length
  if (ranges<=0) return null
  return { mean:[means-a2*ranges,means,means+a2*ranges], range:[d3*ranges,ranges,d4*ranges] }
}
