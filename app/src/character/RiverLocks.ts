import * as T from 'three'
import {capeDepth,sweepCrown,sweepForelock,sweepLengths,sweepNape,sweepTemple} from './SweptLocks'
import type {CranialRig} from './PortraitAnatomy'
import {FacialField} from './PortraitAnatomy'

type Part = T.Object3D
type Material = T.Material
type Triple = [number,number,number]
type Brush = {
  patch:(columns:number,rows:number,fn:(u:number,v:number)=>T.Vector3,closed?:boolean)=>T.BufferGeometry
  mesh:(o:Part,g:T.BufferGeometry,m:Material)=>T.Mesh
  join:(node:Part)=>void
}
type Dye = {
  base:Material;card:Material;pin:Material;edge:Material;cord:Material;stone:Material
}
const {sin,cos,PI,abs,pow,max,min}=Math
const {smoothstep,lerp}=T.MathUtils
const tau=PI*2
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const edge=[
  [0,57],[.32,56],[.58,51.5],[.84,40],[.998,27],[1.17,10],
  [1.31,-14],[1.388,-14.4],[1.475,-8.1],[1.626,-5.1],
  [1.74,-21],[1.88,-68],[2.14,-84],[2.66,-98],[PI,-104]
]
/** Round the frontal line, dip at the temples and curl just above each helix. */
function fringe(a:number){
  const t=abs(Math.atan2(sin(a),cos(a)))
  let i=0
  while(i<edge.length-2&&t>edge[i+1][0])i++
  const [x,y]=edge[i],[x2,y2]=edge[i+1],[x0,y0]=edge[max(0,i-1)],[x3,y3]=edge[min(edge.length-1,i+2)]
  const k=(t-x)/(x2-x),m=(y2-y0)/(x2-x0),n=(y3-y)/(x3-x)
  return .001*(lerp(y,y2,k*k*(3-2*k))+(x2-x)*k*(1-k)*((1-k)*m-k*n))
}

/** Lock-to-lock construction, front=-Z, +Y up. All three styles share
 * scalp and RBF forehead registration, not the loose silhouette or pin. */
export function riverLocks(hair:Part,pony:Part,style:number,width:number,rig:CranialRig,surfaceAt:(a:number,y:number)=>T.Vector3,dye:Dye,brush:Brush,natural=false,refCut=false,atelier=false,sidePart=false){
  const {patch,mesh,join}=brush
  const {base,pin,edge,cord,stone}=dye
  const high=style===1,low=style===2,w=1+.115*width
  // This is the reference cut's independent, reversible experiment.
  // Other hair lengths and actors still run the old geometry byte for byte.
  const sculpt=refCut&&atelier&&style===0
  const swept=sculpt&&sidePart
  const round=(a:number,m:number,r:number)=>Math.exp(-((Math.atan2(sin(a-m),cos(a-m))/r)**2))
  const shape=new FacialField(rig,{width},false)
  const seed=(i:number)=>sin(i*21.593+.74)
  const scalp=(a:number,v:number,pad=0)=>{
    const x=sin(a),z=cos(a)
    // The cap traverses [0,2π], the small hairs straddle zero.  Use the
    // same signed, periodic forehead coordinate in both parameterizations.
    const az=refCut?Math.atan2(x,z):a
    const refLine=swept?(smoothstep(z,.22,.81)*(.0101+.0028*round(az,-.46,.24)
      -.0047*round(az,-.03,.19)-.0046*round(az,.69,.29)+.00053*sin(17*az+.4))
      -.0066*round(az,1.05,.26)-.0064*round(az,-1.07,.22)):sculpt?(smoothstep(z,.16,.78)*(.0121+.0065*round(az,-.27,.17)
      -.0165*round(az,.56,.37)-.0045*round(az,-.62,.28)+.00035*sin(19*az+.4))
      -.0074*round(az,1.07,.20)-.0064*round(az,-1.08,.19)-.0090*round(az,-.766,.123)):refCut?smoothstep(z,.21,.92)*(.0077+.00110*sin(15.*az+1.1)+.00055*sin(30.*az+.57)
      +.00265*sin(az*3.8+.38)-.00255*Math.exp(-(((az-.09)/.142)**2))):0
    const grain=refCut?lerp(sin(a*5.44+.31),sin(az*5.44+.31),smoothstep(z,.02,.62)):sin(a*5.44+.31)
    const end=sculpt?fringe(a)+refLine+(natural?.00047*grain-.0033*smoothstep(z,.43,.95):0)
      +.32*(.00084*sin(7*a)+.00048*sin(9*a+1.13)+.00028*cos(16*a+.56)):
      fringe(a)+refLine+(natural?.00155*grain-.0033*smoothstep(z,.43,.95):0)+.00084*sin(7*a)+.00048*sin(9*a+1.13)+.00028*cos(16*a+.56)
    const t=lerp(Math.asin((end-.005)/.131),PI*.5,v)
    const f=cos(t),ear=Math.exp(-((z-.048)**2)/.046)
    const hairline=1-smoothstep(v,0,.129)
    const cover=.0046*smoothstep(v,.01,.31)*(1-smoothstep(v,.69,.98))
    const rx=(.0859+cover-.0037*hairline-.0066*hairline*ear+.00058*sin(6*a+v*4.6))*w
    const rz=(z>=0?.111:.117)+cover-.0037*hairline
    // A combed crown rather than a row of equally high overlapping planks.
    const crest=sculpt?smoothstep(v,.02,.19)*(1-smoothstep(v,.67,.94)):0
    const split=-.34-.15*sin(PI*v)
    const flow=.73-.68*smoothstep(v,.045,.76)
    const broad=round(az,flow,.44),narrow=round(az,split-.41,.29)
    const part=round(az,split,.10)
    const partBed=sculpt?crest*(.0079*broad+.0043*narrow+.0010*cos(3*az)-.00260*part):0
    const rise=sculpt?crest*(.0021+.0074*broad+.0036*narrow-.0025*part):0
    const lift=sculpt?(.0047*smoothstep(v,.14,.77)+.0041*smoothstep(v,.49,.79)*(1-smoothstep(v,.86,1))):0
    const rear=sculpt?smoothstep(v,.14,.65)*(1-smoothstep(v,.88,1))*smoothstep(-z,-.11,.79):0
    const rake=sculpt?.0058*smoothstep(v,.18,.94):0
    const p=sculpt?V((rx+pad+partBed+.0014*rear)*x*f,.005+(.131+pad+rise+lift+.0040*rear)*sin(t),
      .005-(rz+pad+partBed+.0032*rear)*z*f+rake):V((rx+pad)*x*f,.005+(.131+pad)*sin(t),.005-(rz+pad)*z*f)
    if(swept){
      // Keep the rear skull sleek, with the volume concentrated at the
      // dominant front curl rather than a second domed lump on the vertex.
      const high=smoothstep(p.y,.073,.14)
      p.y-=.007*high
      p.z+=.0058*high+.0034*crest*smoothstep(z,.12,.72)
      p.x+=.004*high
    }
    shape.deform(p,p)
    if(swept)sweepCrown(p)
    // Register roots to the actual sculpt (including non-default cast rigs).
    // Taper the first band under the forehead so the side view has no ledge.
    const blend=(1-smoothstep(v,0,.151))*smoothstep(z,.13,.51)
    if(blend>0){
      const surface=surfaceAt(a,.005+.131*sin(t))
      const root=natural?.00023+.00018*cos(7*a):-.00027+.00028*cos(14*a)+.00017*sin(21*a+.7)
      const lift=root+pad+.0031*smoothstep(v,.002,.127)
      surface.x+=x*lift;surface.z-=z*lift
      p.lerp(surface,blend)
    }
    if(sculpt){
      // Root sleeve closes the tiny near-tangent scalp clearance between
      // the inset temple edge and the asymmetric lock, without changing
      // either outline at the eye or adding an exposed card.
      const guard=smoothstep(v,.007,.064)*(1-smoothstep(v,.18,.36))
      const skinFit=guard*(.0031*round(az,-.91,.27)+.0018*round(az,.91,.25)+.0018*round(az,-.766,.14))
      p.x+=x*skinFit
      p.z-=z*skinFit
    }
    return p
  }
  // No cards on the silhouette. Angular arclength parameterisation shares
  // seam normals. A thicker keel and narrow edges catch a strip of light
  // across each tuft without turning a lock into a cylindrical cord.
  const hull=patch(sculpt?160:124,sculpt?43:29,(u,v)=>{
    const a=tau*u
    // Transport along the two roots; v stays monotone up the crown.
    // The stronger sweep tracks toward +x as it flows toward the temple.
    // Each curl is rooted along the asymmetric forehead line. Its
    // cut moves toward the diagonal part as the rows climb and flatten
    // along the crown, while the back remains a separate combed run.
    const side=Math.atan2(sin(a+.27),cos(a+.27))
    const ramp=smoothstep(v,.010,.65)*(1-smoothstep(v,.83,1))
    const frontFold=Math.exp(-((side/1.33)**4))
    const travel=-ramp*frontFold*(.68*side+.095*Math.sin(PI*v))
    return sculpt?scalp(a+travel,min(v,.99986)):scalp(a,v)
  },true)
  if(sculpt){
    const uv=hull.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)+2)
  }
  mesh(hair,hull,base)
  if(refCut){
    // (root azimuth, lateral sweep, downward drop/mm, root width/mm).
    // Soft, uneven, swept transitional hairs, not a row of vertical teeth.
    const wisps=[
      [-.34,-.063,2.13,.83],[-.278,-.061,1.46,.71],
      [-.188,-.054,2.34,1.03],[-.166,-.042,1.44,.62],
      [-.080,-.059,1.74,.77],[-.019,-.045,1.13,.65],
      [.059,-.058,2.60,.91],[.087,-.047,1.33,.60],
      [.143,.038,1.50,.72],[.208,.052,2.23,.90],[.301,.049,1.67,.73]
    ]
    const fly=sculpt?[
      [-.215,-.046,1.30,.78],[-.145,-.055,1.70,.81],
      [-.113,-.037,1.20,1.0],[-.019,.039,1.05,.83],
      [.060,.046,1.12,.87],[.172,.048,1.58,.86]
    ]:wisps
    for(const [at,sweep,length,width] of fly){
      mesh(hair,patch(4,12,(u,v)=>{
        const t=1-v,drop=.001*length*t*(.24+.76*t)
        const flow=sweep*t*(.45+.55*t)
        const span=.08+.92*smoothstep(v,0,.41)
        const a=at+flow+(u-.5)*width/.071*.001*span
        const lift=(.00033+.000092*span*sin(PI*u))*(1-smoothstep(v,.46,.95))
        const p=scalp(a,.013*v,lift)
        p.y-=drop; p.z-=.44*drop
        return p
      }),base)
    }
  }
  type Section=[number,number,number,number]
  const fringeNode=new T.Group()
  fringeNode.name='偏分 · 前额与鬓角'
  hair.add(fringeNode)
  function leaf(node:Part,keys:Section[],guide:Triple,fullness=.32,roll=0,name?:string,registered=false){
    const dome=node===hair||node===fringeNode
    const shapeLine=new T.CatmullRomCurve3(keys.map(([x,y,z])=>registered?V(x,y,z).multiplyScalar(.001):
      V(x*w*(dome?.974:1),y-(dome?1.18*smoothstep(y,45,139):0),z).multiplyScalar(.001)),false,'centripetal')
    const count=keys.length*4,rows:{point:T.Vector3;right:T.Vector3;front:T.Vector3;half:number}[]=[]
    const outward=V(...guide).normalize(),rot=new T.Quaternion()
    const transport=V(),tangent=V()
    for(let j=0;j<=count;j++){
      const t=j/count,point=shapeLine.getPoint(t),dir=shapeLine.getTangent(t)
      const k=t*(keys.length-1),i=min(keys.length-2,Math.floor(k)),f=k-i
      const l=keys[max(i-1,0)][3],a=keys[i][3],b=keys[i+1][3],r=keys[min(i+2,keys.length-1)][3]
      const half=.001*(dome?.965:1)*max(.034,lerp(a,b,f*f*(3-2*f))+.5*f*(1-f)*((1-f)*(b-l)-f*(r-a)))
      // Carry the frame from the preceding section so the comb-over and
      // crest don't turn inside out when their tangent points at the camera.
      const normal=(node===hair||node===fringeNode)
        ?V(point.x*1.52,(point.y-.005)*.74,point.z-.005).normalize()
          .lerp(outward,.25+.75*smoothstep(t,.25,.85)).normalize()
        :outward
      const right=V().crossVectors(normal,dir)
      if(j){
        transport.applyQuaternion(rot.setFromUnitVectors(tangent,dir))
        if(right.dot(transport)<0)right.negate()
        if(right.lengthSq()<.013)right.copy(transport)
        else right.normalize().lerp(transport,.76).normalize()
      }else right.normalize()
      tangent.copy(dir);transport.copy(right)
      right.applyAxisAngle(dir,roll*(t-.24))
      const front=V().crossVectors(dir,right).normalize()
      if(!registered&&(node===hair||node===fringeNode))shape.deform(point,point)
      rows.push({point,right,front,half})
    }
    const slim=swept&&keys.every(q=>q[3]<5)
    const columns=slim?8:swept&&registered?(dome?24:14):sculpt?(dome?(registered?28:20):16):12
    const lock=mesh(node,patch(columns,count,(u,v)=>{
      const {point,right,front,half}=rows[Math.round(count*v)]
      const a=(u-.5)*tau,x=sin(a),z=cos(a)
      // Continuous curvature across the centre of the fold on the new
      // reference hair. Fine grooves remain shallow on the outer dome;
      // edge thickness and the UV seam stay smooth when the head turns.
      const transition=registered?.50+.50*smoothstep(v,.09,.32):1
      const relief=sculpt&&dome?.032*sin(13.3*x+2.1*v+3*roll)*max(0,z)**3
        *(1-smoothstep(v,.74,.97))*transition:0
      const section=sculpt?z*(1-.31*x*x)+.048*x+relief:z*(1-.35*abs(x))+.056*x
      // The crown relief should blend into the rooted dome gradually.
      // Full mid-figure stroke and tip remain the accepted silhouette.
      const feather=registered?.68+.32*smoothstep(v,.09,.36):1
      return point.clone().addScaledVector(right,x*half)
        .addScaledVector(front,section*half*fullness*feather)
    },true),base)
    if(name)lock.name=name
  }

  // Offset forelock in overlapping crescents. Sparse cut-outs are
  // intentional: opening the centre keeps both pupils legible at distance.
  const fall=high?8:low?-4:0
  const ink=(keys:Section[],d=.32,roll=.14)=>leaf(fringeNode,keys,[0,.23,-1],d,roll)
  if(swept){
    sweepForelock(fringeNode,leaf,scalp)
    sweepLengths(hair,leaf,join)
    sweepNape(hair,leaf,join)
  }else if(sculpt){
    type Rac=[number,number,number,number]
    const grown=(roots:Rac[],tail:Section[],r:number,lean:number,guide:Triple,name:string)=>{
      // Each shape key up to the temples is measured on the actual
      // deformed crown instead of guessing a free loop in space.
      const glued:Section[]=roots.map(([az,v,clearance,b])=>{
        const p=scalp(az,v,.001*clearance);return [p.x*1000,p.y*1000,p.z*1000,b]
      })
      for(const [x,y,z,b] of tail){
        const p=shape.deform(V(x*w*.974,y,z).multiplyScalar(.001))
        glued.push([p.x*1000,p.y*1000,p.z*1000,b])
      }
      leaf(fringeNode,glued,guide,r,lean,name,true)
    }
    // A rooted part shape reuses the head's true arcs. The lifted
    // principal sweep travels diagonally out, then falls as one long S.
    grown([[-.49,.716,-1.36,1.55],[-.44,.560,.42,9.45],[-.32,.452,2.76,16.0],
      [-.16,.356,3.91,20.9],[.09,.274,4.41,20.8],[.35,.195,4.3,19.7],
      [.60,.122,2.9,15.2],[.76,.061,2.4,11.75],[.89,.029,2.5,9.3]],
      [[67.7,12,-62,9.0],[73.8,-17,-55,8.35],[75.1,-53,-53,7.92],[68.1,-96,-57,7.6],
      [68,-145,-66,7.75],[74,-208,-83,7.35],[80,-267,-98,5.9],
      [84,-328,-107,3.7],[90,-384,-112,.18]],
      .26,.19,[.18,.17,-1],'贴根长鬓主梳')
    grown([[-.45,.668,-2.1,1.2],[-.51,.522,1.16,8.65],[-.62,.391,2.34,12.1],
      [-.72,.248,2.8,12.5],[-.84,.136,2.22,11.1],[-.94,.072,1.85,9.3],
      [-1.02,.035,1.76,8.4]],
      [[-72,10,-52,7.25],[-75,-19,-44,6.9],[-77,-54,-39,6.7],
      [-76,-99,-47,7.15],[-74,-147,-55,7.5],[-78,-201,-69,6.65],
      [-83,-256,-84,5.15],[-88,-310,-97,2.8],[-92,-353,-102,.17]],
      .23,-.13,[-.30,.15,-1],'贴根短侧回梳')
  }else if(refCut){
    // Continuous opposite arches from the crown; keep the nose/brow lines open.
    // Each width drops to a single point when it reaches the temple.
    for(let i=0;i<5;i++){
      const j=i-2,p=j*5.9
      ink([[-20+p,136,24,2],[-25+p,133,-17,7.5],[-15+p,116,-61,8.8],
       [1+p,95,-86,10],[22+p,76,-94,10.5],[39+p,54,-88,8.0],
       [53+p*.75,31,-76,5.8],[64+p*.44,7-4*j,-66,.065]],.32,j*.032)
    }
    for(let i=0;i<4;i++){
      const j=i-1,p=j*5.3
      ink([[-24+p,132,17,2],[-31+p,120,-25,8.5],[-41+p,101,-62,10],
       [-51+p,75,-79,10.4],[-62+p,51,-77,8.7],[-71+p*.54,26,-67,5.3],
       [-74+p*.42,5-5*j,-57,.07]],.29,-j*.038)
    }
  }else{
  ink([[1,117,38,2],[2,136,-3,16],[8,117,-58,21],[8,89,-87,23],[-10,70,-100,25],[-36,47,-98,22],
       [-54,26,-84,14],[-61,3+fall,-69,.08]],.35,.27)
  ink([[10,119,36,3],[17,137,-8,12],[19,115,-62,15],[17,89,-94,16],[7,63,-109,17],[-14,42,-110,13.5],
       [-34,23,-103,9],[-46,8+fall,-92,.05]],.38,.14)
  // Restrained S forelock: upper bend out, lower bend back. Keep the
  // original skin clearance and narrow its frontal mass by a third.
  ink([[21,115,-46,2.4],[18,88,-91,5.8],[22,67,-104,7.1],[19,55,-108,6.4],
       [9,45,-111,4.4],[-5,35,-108,3.2],[-14,25+fall*.4,-103,1.46],
       [-16,16+fall*.5,-101,.04]],.30,-.24)
  ink([[4,122,41,3],[20,134,-6,13],[30,111,-55,18],[36,87,-84,18],[44,62,-93,17],[52,38,-89,15],
       [54,21,-86,9],[48,1+fall,-87,.07]],.35,-.24)
  ink([[20,121,-10,4],[28,117,-54,11],[30,90,-94,13],[33,60,-103,12],[37,36,-99,10],
       [34,19,-99,5],[27,9+fall,-99,.04]],.34,-.29)
  ink([[-10,114,26,4],[-31,119,-36,15],[-45,83,-80,13],[-60,52,-80,13],
       [-68,35,-68,8],[-77,13+fall,-53,.08]],.29,.15)
  // Short overhanging splinters break up the negative spaces near the
  // hairline. They too have a shaped return, not a transparent flat edge.
  ink([[11,64,-103,3],[1,41,-110,4],[-14,28,-109,3.24],[-31,13+fall,-102,.04]],.3)
  ink([[31,80,-92,4],[42,55,-98,6.1],[46,32,-97,4.5],[42,14+fall,-95,.05]],.32)
  }
  for(const s of [-1,1]){
    const length=low?-148:high?-84:-115
    const side=(keys:Section[],d=.33,roll=0)=>leaf(fringeNode,
      keys.map(([x,y,z,r])=>[s*x,y,z,r]),[.79*s,.08,-.74],d,roll*s)
    if(swept){
      sweepTemple(hair,leaf,scalp,s)
    }else if(sculpt){
      const leader=s===1
      // Only the under-slips remain separate at the lower edge.
      side(leader?[
        [70,4,-48,.5],[75,-29,-42,2.5],[77,-78,-49,2.8],[74,-131,-63,2.7],
        [78,-201,-83,2.7],[84,-258,-92,2.4],[89,-307,-99,1.56],[94,-356,-105,.16]]:
        [[70,13,-44,.55],[76,-23,-42,2.45],[77,-69,-43,2.4],[76,-124,-51,2.75],
        [80,-173,-62,2.6],[84,-212,-71,2.5],[86,-258,-85,1.8],
        [90,-299,-93,1.16],[94,-338,-97,.16]],.21,-.18)
    }else {
    side([[13,111,24,3],[36,119,-28,12],[56,89,-63,20],[66,64,-71,22],[75,42,-63,19],[78,20,-51,14],
          [75,-4,-45,8],[79,-29+s*6,-43,.04]],.41,.49)
    // On the standard cut the dominant side lock sweeps laterally, then
    // eases behind the mandibular plane rather than drawing a straight
    // line across the eye and front of the jaw in a 45-degree camera.
    // The stylized short/long editor alternatives retain their own fall.
    side(style===0?
         [[35,96,-45,3],[54,75,-76,12],[66,48,-75,11.4],[74,18,-65,9.5],[78,-13,-55,7.4],
          [80,-38,-45,5.6],[77,-68+s*5,-43,3.15],[71,length*.87+8*s,-51,.04]]:
         [[35,96,-45,3],[54,75,-76,12],[64,48,-78,12],[68,18,-75,10.3],[67,-13,-71,8.6],
          [70,-38,-67,6.1],[68,-68+s*5,-65,3.6],[61,length*.87+8*s,-68,.04]],.35,.19)
    side([[62,58,-59,3],[70,27,-67,7],[73,-4,-60,6.1],[74,-29,-49,4.4],
          [71,-62+4*s,-45,.04]],.35,-.2)
    side(style===0?[[62,31,-78,1.1],[65,8,-76,2.62],[64,-15,-72,2.41],
          [68,-34,-65,1.37],[65,-53+s*6,-62,.05]]:
          [[61,31,-78,1.1],[58,9,-83,3.3],[56,-17,-79,2.8],
          [59,-37,-76,1.9],[56,-58+s*6,-74,.05]],.3,-.24)
    if(refCut)side([[59,76,-67,1],[67,49,-76,7.9],[73,16,-60,8.7],[74,-25,-48,8.8],
      [70,-69,-58,7.75],[68,-124,-70,6.45],[75,-206,-84,5.9],[82,-283,-105,4.3],[90,-398+s*10,-111,.05]],.36,.28)
    // Two thin, asymmetrically staggered temple hairs on each side.
    // Solid closed tips, separate silhouettes, no alpha card at the ear.
    side([[69,37,-71,.9],[73,21,-69,2.25],[75,2,-66,1.92],[72,-16,-62,1.25],
          [73,-34+s*7,-58,.52],[76,-48+s*7,-56,.045]],.38,.24)
    side([[71,21,-59,.65],[76,3,-57,1.42],[78,-16,-54,1.25],[77,-34,-50,.79],
          [79,-51-s*7,-46,.045]],.37,-.28)
    }
    // Crown curls and the sweep behind the ear are distinct from the two
    // sideburns, with a gap left free for the helix and earring anchors.
    const sweep=(keys:Section[],d=.4,r=0)=>leaf(hair,keys.map(([x,y,z,b])=>[s*x,y,z,b]),[s,.42,.02],d,r*s)
    if(!sculpt){
    sweep([[9,115,58,3],[30,124,17,14],[50,107,-40,18],[73,78,-51,19.2],[88,53,-35,15],
           [90,25,-23,8.8],[94,2,-26,.08]],.49,-.17)
    sweep([[7,114,55,3],[41,117,28,16],[70,90,10,23],
           [88,62,-8,21],[92,38,-8,12],[93,21,-15,.04]],.41,.47)
    sweep([[12,110,44,4],[51,100,51,16],[70,79,42,18],[85,60,25,21],[88,28,18,16],
           [91,-1,26,9],[98,-27,30,.04]],.4,-.31)
    sweep([[28,94,49,3],[55,87,47,13],[78,54,46,17],[85,14,31,18],[80,-21,24,13],
           [76,-57,33,9],[76,-101+s*7,44,.08]],.41,.1)
    }
    if(!swept)for(let i=0;i<(low?5:3);i++){
      const r=seed(i+11*s),x=71-i*14,z=60+i*15
      const reach=(low?-404:high?-110:-175)-i*14+r*24
      leaf(hair,[[x*s*.54,94,55,5],[x*s,48,z,19],[s*(x+5),-18,z+10,22],
        [(x+4)*s,reach*.46,z+25,15],[(x+10+r*3)*s,reach*.77,z+36,11],
        [(x+15+11*r)*s,reach,z+45+r*21,.055]],[s*.66,.1,1],.46,.5*r)
    }
    if(!sculpt){
      const highRoll=s===1?1:0
      sweep([[10,108,41,1],[38,123+highRoll,3,16],[54,107,-46,17],[57,78,-74,14],
             [61,55,-78,8],[66,30,-79,.04]],.38,-.31)
    }
  }

  // The transverse pin is fixed to the knot, not to loose rear lengths.
  // Local X is the only axis around which this spline lathe revolves.
  const tie=swept?V(0,.047,.111):shape.deform(V(0,refCut?.082:high?.134:low?.111:.129,refCut?.083:high?.031:low?.067:.055))
  pony.position.copy(tie)
  const crown=new T.Group();crown.name='束发';crown.position.copy(tie);hair.add(crown)
  const collar=(steps:Triple[],mat:Material,tilt=0)=>{
    mesh(crown,patch(41,steps.length-1,(u,v)=>{
      const [y,r,d]=steps[Math.round(v*(steps.length-1))]
      const a=tau*u
      return V(.001*r*sin(a),.001*(y+tilt*cos(a)),.001*d*cos(a))
    },true),mat)
  }
  collar(sculpt?[[-21,25,26],[-7,34,32],[10,38,35],[22,36,35],[32,29,27],[39,14,15],[41,.1,.1]]:
    [[-23,28,29],[2,39,35],[30,37,30],[42,26,24],[46,.1,.1]],base)
  if(high){
    collar([[1,40,36],[4,43,37],[8,43,37],[11,41,36],[25,39,34],[34,42,38],[38,42,38],[41,37,34]],edge,3.5)
    collar([[9,42,37],[12,41.9,36.7]],cord,3.5)
    for(let j=0;j<8;j++){
      const a=tau*j/8,x=sin(a),z=cos(a)
      leaf(crown,[[24*x,27,22*z,7],[28*x,46,28*z,14],[21*x,57,22*z,10],[3*x,55,8*z,.08]],[x,.2,z],.52)
    }
  }else if(low){
    collar([[-4,39,36],[2,43,39],[24,39,35],[28,41,36],[31,40,36],[34,31,30]],stone,3.7)
    collar([[7,43,38],[10,42,38],[13,41,37]],edge,4)
  }else{
    if(sculpt){
      collar([[-6,37,35],[0,39.5,37],[6,39.4,37],[11,38.7,35.5],[17,36.5,35]],base,3.2)
      collar([[5,39.8,37.4],[6,39.6,37.2]],edge,3.2)
    }else{
      collar([[-6,40,37],[1,42,39],[7,42,39],[12,41,38],[19,40,37],[22,39,35]],cord,3.6)
      collar([[10,41.9,38.7],[12,41.6,38.7]],edge,3.6)
    }
  }
  const shaft=(rows:number[][],material:Material)=>{
    mesh(crown,patch(16,rows.length-1,(u,v)=>{
      const [x,r]=rows[Math.round(v*(rows.length-1))],a=u*tau
      if(swept)return V(.001*x,.001*(3+.174*x+.71*r*cos(a)),.001*(-5+.71*r*sin(a)))
      return V(.00092*x,.001*((refCut?6:24)+.043*x+.88*r*cos(a)),.001*(-4+.88*r*sin(a)))
    },true),material)
  }
  shaft([[-108,.06],[-98,1.25],[-73,1.81],[74,2.95],[93,3.15],[108,2.38],[110,.05]],pin)
  shaft([[74,2.98],[76,3.53],[85,3.68],[88,3.11],[92,3.82],[95,3.67]],edge)
  shaft([[95,3.15],[98,4],[103,5.1],[110,4.3],[116,1.71],[119,.12]],style===0?pin:stone)
  // Six unequal ribbons form the tail. Their roots meet the fixed tie;
  // the visible fall changes phase independently beneath that attachment.
  const fallLength=swept?569:refCut?413:low?498:high?248:378
  for(let i=0;i<6;i++){
    const a=tau*i/6,x=sin(a),z=cos(a),r=seed(i+31)
    const bundle=new T.Group();bundle.name='韩立 · 马尾动态束 '+(i+1)
    bundle.userData.riverTailBundle=i
    if(swept)bundle.userData.sweptTail=true
    pony.add(bundle)
    leaf(bundle,swept?[[19*x,12,6*z,7],[22*x,8+5*z,18+10*z,19],
        [31*x,-18+4*z,42+12*z,25],[40*x+4,-61,57+16*z,27.3],
        [45*x+5,-126,64+19*z,26.3],[49*x+3,-224,65+24*z,24.5],
        [50*x-4,-336,64+24*z,21.7],[48*x-6,-429,64+25*z,15],
        [51*x+10*r,-509-21*r,71+24*z,8.1],[49*x+16*r,-fallLength-32*r,82+22*z,.17]]:
        sculpt?[[19*x,12,6*z,7],[22*x,9+5*z,17+8*z,19],
        [28*x,-13+5*z,42+11*z,22],[34*x+5,-50,55+17*z,22],
        [36*x+9,-fallLength*.36,64+21*z,20],[40*x+9,-fallLength*.68,70+22*z,11.7],
        [47*x+13*r,-fallLength-40*r,112+27*z,.19]]:
        [[19*x,12,6*z,7],[25*x,(refCut?20:32)+9*z,31+14*z,21],
        [30*x,(refCut?12:28)+12*z,67+16*z,23],[36*x+6,-19,96+22*z,23],
        [38*x+10,-fallLength*.33,105+23*z,21],[42*x+9,-fallLength*.68,104+25*z,12],
        [54*x+14*r,-fallLength-55*r,141+35*z,.05]],[.54*x,.27,1],.49,.53*r)
    // Relocate local pivot to this bundle's first ring, keeping its
    // rest-pose geometry exactly at the sculpted tie (no floating roots).
    const pivot=V(19*x*w,12,6*z).multiplyScalar(.001)
    bundle.position.copy(pivot)
    for(const child of bundle.children)if(child instanceof T.Mesh){
      child.geometry.translate(-pivot.x,-pivot.y,-pivot.z)
      child.userData.celPart='hair'
    }
  }
  join(crown);join(fringeNode);join(hair);join(pony)
  for(const node of [hair,crown,pony,fringeNode]){
    for(const child of node.children)if(child instanceof T.Mesh){
      child.userData.celPart=child.material===base?(node===fringeNode?'fringe':'hair'):'ornament'
      if(node===fringeNode&&!child.name)child.name='偏分 · 整簇实面'
    }
  }
}


// Express the tie in the same local coordinate system as the moving coat.
// The six ribbons should not follow an upward chin into the shoulder blades.
// Estimate the inner edge at their widest two stations; blend the correction
// before actual contact. Root positions and the animator's pony pivot stay put.
const tieSpace=new T.Matrix4()
function tailLimit(pony:Part){
  const head=pony.parent,neck=head?.parent
  if(!head||!neck||!pony.children[0]?.userData.sweptTail)return null
  neck.updateMatrix();head.updateMatrix();pony.updateMatrix()
  return tieSpace.multiplyMatrices(neck.matrix,head.matrix).multiply(pony.matrix).elements
}
function keepClear(e:readonly number[],i:number,bend:number,cape:number){
  const a=tau*i/6,x=sin(a),z=cos(a)
  const reach=e[2]*x*.048+e[10]*(.064+z*.024)+e[14]
  // A positive pitch moves the lower end *towards* the chest.
  const slope=max(.4,e[10])
  const upper=(reach-e[6]*.206-.148-.9*cape)/(.218*slope)
  const lower=(reach-e[6]*.367-.134-1.18*cape)/(.379*slope)
  const gap=bend-min(upper,lower)
  return bend-.5*(gap+Math.sqrt(gap*gap+.0016))
}

/** Deterministic, allocation-free secondary motion on the six bound ribbons.
 * Angles stay small at rest and phase out from the common root in movement. */
export function animateRiverTail(pony:Part,time:number,wind:number){
  const drive=smoothstep(wind,0,1.2),frame=tailLimit(pony),cape=capeDepth(pony.parent)
  for(const bundle of pony.children){
    const i=bundle.userData.riverTailBundle
    if(typeof i!=='number')continue
    const phase=i*.83,amp=.007+.031*drive
    const bend=(.013+.057*drive)*sin(time*(2.26+.048*i)+phase*.59)+.027*drive
    bundle.rotation.x=frame?keepClear(frame,i,bend,cape):bend
    bundle.rotation.z=amp*sin(time*(2.04+.061*i)+phase)
    bundle.rotation.y=(.004+.012*drive)*sin(time*1.71+phase*.71)
  }
}
