/** Survey buttons are 46 CSS px wide. Their actual projected positions stay
 * unchanged: offset only the handle and draw a leader to the real trace. */
export interface SurveyPoint { id:string; kind:'open'|'ward'|'self'; x:number; y:number }
export interface SurveyBounds { left:number; right:number; top:number; bottom:number }
export interface SurveyHandle { x:number;y:number;members:SurveyPoint[] }
const step=48
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi))
const weight={self:0,ward:1,open:2}

/** A bird's-eye view can fit several witnesses on a single pixel. Collapse
 * only adjacent open signals there: a ward must never masquerade as an open
 * subject, and the player's own mark must always remain distinct. */
export function arrangeSurvey(points:readonly SurveyPoint[],rect:SurveyBounds,wide:boolean,clear:readonly SurveyBounds[]=[]):SurveyHandle[]{
 const layout:SurveyHandle[]=[]
 const occupied=(x:number,y:number)=>layout.some(o=>Math.abs(o.x-x)<step-.001&&Math.abs(o.y-y)<step-.001)
 const obscures=(x:number,y:number)=>clear.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom)
 const ordered=[...points].sort((a,b)=>weight[a.kind]-weight[b.kind])
 for(const point of ordered){
  if(!Number.isFinite(point.x)||!Number.isFinite(point.y))continue
  const peers=point.kind==='open'&&wide?layout.find(g=>{
   const a=g.members[0]
   return a.kind==='open'&&Math.hypot(point.x-a.x,point.y-a.y)<30
  }):null
  if(peers){peers.members.push(point);continue}
  const homeX=clamp(point.x,rect.left,rect.right),homeY=clamp(point.y,rect.top,rect.bottom)
  const home={x:homeX,y:homeY,members:[point]}
  if(!occupied(homeX,homeY)&&!obscures(homeX,homeY)){layout.push(home);continue}
  // The nearest free spot for a square handle lies against an occupied
  // edge, not necessarily on a grid centred on the new projected point.
  // Only generate candidates on collision; cap reach before falling back
  // to a same-kind stack instead of drawing a line across the whole map.
  const xs=new Set([homeX]),ys=new Set([homeY])
  for(const o of layout){
   if(Math.abs(o.x-homeX)>step*4||Math.abs(o.y-homeY)>step*4)continue
   for(const d of [-step,step]){
    const x=o.x+d,y=o.y+d
    if(x>=rect.left&&x<=rect.right&&Math.abs(x-homeX)<=step*3)xs.add(x)
    if(y>=rect.top&&y<=rect.bottom&&Math.abs(y-homeY)<=step*3)ys.add(y)
   }
  }
  // In close-up, prefer the edge of a witness over covering their pose.
  // A free, reachable button always takes priority on packed displays.
  // Cap extra edge combinations for very dense groups. All witnesses
  // still count when scoring the candidates, not just those sampled.
  let sampled=0
  for(const r of clear){
   if(r.right<homeX-step*2||r.left>homeX+step*2||r.top>homeY+step*2||r.bottom<homeY-step*2)continue
   if(++sampled>8)break
   for(const x of [r.left,r.right])if(x>=rect.left&&x<=rect.right&&Math.abs(x-homeX)<=step*2)xs.add(x)
   for(const y of [r.top,r.bottom])if(y>=rect.top&&y<=rect.bottom&&Math.abs(y-homeY)<=step*2)ys.add(y)
  }
  let best:SurveyHandle|undefined,bestD=Infinity
  for(const x of xs)for(const y of ys){
   let dist=(x-point.x)**2+(y-point.y)**2
   if(dist>=bestD||occupied(x,y))continue
   if(obscures(x,y)){dist+=step*step*2;if(dist>=bestD)continue}
   best={x,y,members:[point]};bestD=dist
  }
  if(best){layout.push(best);continue}
  // Very short landscape screens can run out of slots. Keep a cycleable
  // group of the same kind rather than losing the trace or stacking buttons.
  let closest:SurveyHandle|undefined
  for(const g of layout){
   if(point.kind!==g.members[0].kind)continue
   const d=(point.x-g.x)**2+(point.y-g.y)**2
   if(d<bestD){closest=g;bestD=d}
  }
  if(closest)closest.members.push(point)
  else layout.push({x:homeX,y:homeY,members:[point]})
 }
 return layout
}

export function surveyHeading(dx:number,dz:number){
 if(Math.hypot(dx,dz)<1)return '近旁'
 return ['北','东北','东','东南','南','西南','西','西北'][(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8]
}
