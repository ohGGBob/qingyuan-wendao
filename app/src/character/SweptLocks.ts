import {BufferAttribute,DynamicDrawUsage,Group,MathUtils,Matrix4,Mesh,Object3D,ShaderMaterial,type Vector3} from 'three'

type Key=[number,number,number,number]
type Axis=[number,number,number]
type Ink=(node:Object3D,keys:Key[],out:Axis,fullness:number,roll:number,tag:string,registered:boolean)=>void
const {smoothstep,lerp}=MathUtils
type Scalp=(azimuth:number,v:number)=>Vector3

// Fit the mobile part of the hair to an added lapel or cape. Clearances
// are measured in chest space. The head remains a rigid, unchanged anchor;
// a weak per-actor key survives a coiffure rebuild without touching a save.
type Layer={lapel:number,cape:number}
const layers=new WeakMap<Object3D,Layer>()
export function fitSilkToCoat(head:Object3D,lapel:number,cape:number){
  if(lapel||cape)layers.set(head,{lapel,cape})
  else layers.delete(head)
}
export function capeDepth(head:Object3D|null){
  return head?layers.get(head)?.cape??0:0
}

/** The old pole was depressed between two taller rings. A single dome in
 * physical head space keeps the combed sides, but removes that central fin
 * even when the silhouette is seen from just above the part. */
export function sweepCrown(p:Vector3){
  if(p.y<=.096)return
  const x=p.x-.003,z=p.z-.016
  const left=.0017*Math.exp(-(((x-.017)/.033)**2+((z+.043)/.045)**2))
  const groove=.0018*Math.exp(-(((x+.020)/.015)**2+((z+.052)/.031)**2))
  p.y=lerp(p.y,.1359-6.45*x*x-3.85*z*z+left-groove,smoothstep(p.y,.096,.122))
}

// Stroke centres are registered to the same displaced cap as the roots.
// Offset along the local ellipsoid normal, after all pole corrections.
function root(scalp:Scalp,a:number,v:number,lift:number,w:number):Key{
  const p=scalp(a,v)
  const x=p.x*1.95,y=p.y-.005,z=(p.z-.005)*1.28
  const d=lift/Math.hypot(x,y,z)
  return [1000*p.x+x*d,1000*p.y+y*d,1000*p.z+z*d,w]
}

/** Previously the ridges ran through the side of the cap. Only their
 * centres remained visible, as isolated horizontal ovals above the ear.
 * Follow the temple to the fastening, burying just the tapered ends. */
export function sweepTemple(node:Object3D,leaf:Ink,scalp:Scalp,s:number){
  const back=(route:Key[],depth:number)=>leaf(node,route.map(([a,v,lift,w])=>
    root(scalp,s*a,v,lift,w)),[s,.5,.28],depth,-.16*s,'回梳',true)
  back([[.97,.111,-2,1.2],[1.14,.217,-.56,8.8],[1.42,.30,.45,13.4],[1.66,.324,.96,14.6],
    [1.95,.472,1.23,14.8],[2.26,.540,.71,13.2],[2.61,.553,.26,9],[2.98,.526,-1.5,.3]],.225)
  back([[1.04,.042,-2,1],[1.23,.157,-.35,7.3],[1.46,.177,.31,10.1],[1.7,.209,.65,11.6],
    [1.96,.403,.91,12.7],[2.29,.470,.74,12],[2.65,.494,.52,9.4],[2.97,.485,-1.4,.18]],.231)
  back([[1.25,.048,-1.6,1],[1.39,.085,.06,5.9],[1.57,.087,.34,7],[1.79,.22,.76,8.3],
    [2.05,.366,.79,9.5],[2.45,.428,.46,8.9],[2.89,.457,-1.23,.2]],.214)
}

/** A drawn part, not two mirrored bangs. Coordinates are millimetres on the
 * approved head. +X projects to the viewer's left. Several fine tips may
 * pass above an eyebrow, but keep the full eye aperture clear on a turn. */
export function sweepForelock(node:Object3D,leaf:Ink,scalp:Scalp){
  const r=(a:number,v:number,lift:number,w:number)=>root(scalp,a,v,lift,w)
  const draw=(keys:Key[],axis:Axis,depth:number,roll:number)=>leaf(node,keys,axis,depth,roll,'分水 · 侧锋',true)
  const broad:Axis=[.29,.08,-1],fine:Axis=[.63,0,-.91],returning:Axis=[-.48,.04,-1]
  // A single generous, slightly rolled wave. Its inside rim leaves the
  // temple before the outer rim, instead of extending a plank to the chest.
  draw([r(-.59,.453,-2.1,1.1),r(-.47,.365,.35,8.4),r(-.231,.31,2.7,16.1),
    r(.052,.23,4.4,19.5),r(.338,.159,4.2,19.4),[43,59,-88,16.6],[55,36,-78,13.3],
    [62,11,-69,11.1],[66,-13,-61,8.0],[66,-35,-55,5.16],[62,-60,-55,2.12],
    [58.8,-82,-58,.09]],broad,.39,.32)
  // Ease out of the cap along the part. The previous unbound arch left a
  // sky-coloured triangle between the upper fold and scalp in both profiles.
  draw([r(-.56,.615,-2.6,1),r(-.46,.535,-.15,7.9),r(-.188,.462,1.5,12.8),
    r(.182,.375,2.46,14.6),r(.515,.283,2.62,13.4),[56,70,-71,11.6],
    [68,43,-60,9.4],[72,17,-54,6.1],[72,-13,-49,3.75],[69,-51,-49,.08]],fine,.35,-.22)
  // The thin inner sweep is not a second full-width bang. Its ends separate
  // into two converging points with a tiny triangular gap on the cheek.
  draw([[7,85,-88,.8],[27,72,-95,2.4],[41,51,-88,2.14],[52,31,-80,1.95],
    [58,11,-75,1.65],[61,-15,-70,1.1],[58,-40,-68,.5],[54,-59,-67,.065]],fine,.38,.38)
  draw([[36,56,-88,.46],[49,35,-82,.79],[56,13,-76,.71],[58,-9,-73,.48],
    [56,-25,-71,.23],[54,-39,-70,.045]],fine,.46,-.05)
  draw([[63,28,-65,1],[72,10,-57,2.65],[75,-10,-47,2.2],[74,-36,-44,1.48],
    [69,-55,-43,1.05],[68,-78,-45,.04]],fine,.31,.04)
  // Short return on the other side of the part. The temple opens earlier;
  // one low stray is all that separates from this side of the bun.
  draw([r(-.55,.469,-1.84,1.3),r(-.58,.356,.97,9.8),r(-.68,.23,2.86,13.1),[-54,66,-73,13.4],
    [-63,46,-68,11.1],[-68,22,-61,8.4],[-69,1,-54,6.3],[-66,-23,-54,4.6],
    [-65,-48,-57,2.63],[-68,-74,-59,.08]],returning,.405,-.25)
  draw([r(-.746,.464,-1.5,.8),r(-.84,.36,.53,7.6),r(-.927,.262,1.7,9.2),[-70,54,-54,8],
    [-76,29,-45,7.5],[-76,11,-38,4.2],[-73,-12,-44,1.6],[-72,-29,-47,.14]],returning,.31,.26)
  draw([[-49,69,-72,.4],[-59,48,-71,1.5],[-62,27,-68,1.15],[-63,6,-63,.84],
    [-61,-13,-62,.47],[-61,-30,-64,.08]],returning,.48,-.12)
  draw([[-72,34,-47,1],[-77,14,-42,1.7],[-77,-8,-36,1.46],[-75,-26,-34,1],
    [-75,-43,-36,.55],[-77,-61,-41,.053]],returning,.38,.29)
}

/** The lower lengths live over the lapels. Above the ear they ride the
 * head; over the collar they follow the chest. The fall uses one shared
 * draw and its real, moving vertex buffer feeds lighting, outline and
 * shadows alike. Never attach to a global body or store pose in a save. */
class ShoulderFall extends Group {
  private readonly local=new Matrix4()
  private readonly last=new Matrix4()
  private rest=new Float32Array()
  private readonly rows:{first:number;last:number;weight:number;phase:number;loose:number;tangent:number;lift:number}[]=[]
  private layer?:Layer
  private clock=NaN
  private speed=NaN
  private pos?:BufferAttribute
  private normals?:BufferAttribute
  private normalRest=new Float32Array()
  private shader?:ShaderMaterial
  constructor(private readonly rear=false){
    super()
    this.name=rear?'分水 · 后衬':'分水 · 胸前双绺'
  }
  bind(){
    const mesh=this.children[0]
    if(!(mesh instanceof Mesh))return
    const {position,normal,uv}=mesh.geometry.attributes
    this.pos=position.setUsage(DynamicDrawUsage)
    this.normals=normal.setUsage(DynamicDrawUsage)
    this.shader=mesh.material
    this.rest=position.array.slice()
    this.normalRest=normal.array.slice()
    mesh.name=this.rear?'沉鬓 · 肩后':'随襟 · 双绺'
    mesh.userData.celPart=this.rear?'hair':'fringe'
    mesh.geometry.computeBoundingSphere()
    mesh.geometry.boundingSphere.radius+=.15
    for(let i=0;i<uv.count;){
      const v=uv.getY(i)
      let j=i
      while(j<uv.count&&uv.getY(j)===v){
        // Keep fibre orientation and stroke frequency. Negative V opts this
        // batch out of the legacy tail's unconditional backwards wind.
        uv.setY(j,v-1);j++
      }
      // The coat is convex. A lateral swing away from the sternum should
      // move a little *back* as well, not open a wedge of air over silk.
      const drop=-position.getY(i),side=Math.sign(position.getX(i))
      this.rows.push({first:i*3,last:j*3,weight:smoothstep(drop,.048,this.rear?.166:.184),
        lift:this.rear
          ?smoothstep(drop,.098,.258)*(1-.57*smoothstep(drop,.36,.556))
          :-smoothstep(drop,.07,.258)*(.74+.26*smoothstep(drop,.265,.428)),
        tangent:side*(this.rear?-.31:.42)*smoothstep(drop,.175,.34),
        phase:(position.getX(i)>0?.42:2.43)-drop*10,loose:smoothstep(drop,.098,.445)})
      i=j
    }
  }
  override updateMatrix(){
    super.updateMatrix()
    const cap=this.parent,head=cap?.parent,neck=head?.parent
    if(!cap||!head||!neck||!this.pos||!this.normals)return
    const time=this.shader?.uniforms?.time?.value??0,wind=this.shader?.uniforms?.wind?.value??0
    // Parent matrices have been refreshed by the scene traversal. The
    // inverse handles scale at the neck and counter-rotation on a stride.
    const m=this.local.multiplyMatrices(neck.matrix,head.matrix).multiply(cap.matrix)
    const layer=layers.get(head)
    if(time===this.clock&&wind===this.speed&&this.last.equals(m)&&layer===this.layer)return
    this.layer=layer
    const lift=layer?(this.rear?layer.cape:layer.lapel):0
    this.clock=time;this.speed=wind;this.last.copy(m)
    const e=m.invert().elements
    const p=this.pos.array,n=this.normals.array,a=this.rest,b=this.normalRest
    for(const row of this.rows){
      const {first,last,weight:w,phase,loose}=row
      if(!w)continue
      const dx=loose*(.0038+.011*wind)*Math.sin(2.22*time+phase)
      const flutter=1+Math.cos(1.73*time+.74*phase)
      const dz=lift*row.lift+dx*row.tangent+loose*(this.rear?.024*wind+.0039*flutter:-(.0012+.0028*wind)*flutter)
      for(let i=first;i<last;i+=3){
        const x=a[i]+dx,y=a[i+1]+.664,z=a[i+2]-.012+dz
        p[i]=a[i]+w*(e[0]*x+e[4]*y+e[8]*z+e[12]-a[i])
        p[i+1]=a[i+1]+w*(e[1]*x+e[5]*y+e[9]*z+e[13]-a[i+1])
        p[i+2]=a[i+2]+w*(e[2]*x+e[6]*y+e[10]*z+e[14]-a[i+2])
        const nx=b[i],ny=b[i+1],nz=b[i+2]
        n[i]=nx+w*(e[0]*nx+e[4]*ny+e[8]*nz-nx)
        n[i+1]=ny+w*(e[1]*nx+e[5]*ny+e[9]*nz-ny)
        n[i+2]=nz+w*(e[2]*nx+e[6]*ny+e[10]*nz-nz)
      }
    }
    this.pos.needsUpdate=this.normals.needsUpdate=true
  }
}

export function sweepLengths(cap:Object3D,leaf:Ink,join:(o:Object3D)=>void){
  const fall=new ShoulderFall()
  cap.add(fall)
  const slip=(sign:number,points:Key[],bank:number,depth:number)=>
    leaf(fall,points.map(([x,y,z,w])=>[sign*x,y,z,w]),[sign*.23,.04,-1],depth,sign*bank,'垂绺',true)
  // The paired locks are not mirrored. The broad side fans over the outer
  // lapel and doubles back near the waist; the short side crosses the lining.
  // Sample depths on the actual placket, not a straight cone from the chin.
  slip(1,[[61,40,-41,1],[69,19,-47,10],[73,-6,-44,11.6],[75,-38,-39,11.7],
    [72,-76,-44,12],[71,-110,-58,12.1],[74,-142,-75,11.65],[79,-175,-95,11.8],
    [84,-204,-114,12.2],[86,-235,-127,12.25],[85,-278,-129,11.83],[81,-319,-126,10.88],
    [77,-365,-121,8.9],[76,-407,-114,6.3],[79,-451,-102,3.1],[85,-478,-96,.1]],-.43,.44)
  slip(1,[[78,7,-36,.5],[81,-30,-37,3.9],[79,-78,-41,4.1],[75,-112,-56,4.5],
    [83,-150,-79,4.5],[93,-193,-105,4.2],[97,-237,-117,3.9],[96,-281,-119,3.4],
    [92,-327,-119,2.93],[87,-381,-116,2.4],[87,-416,-107,1.52],[91,-443,-103,.07]],.17,.38)
  slip(-1,[[61,40,-36,1],[69,15,-41,9.8],[73,-14,-39,10.9],[72,-45,-38,10.7],
    [69,-82,-48,11.25],[68,-118,-59,11.7],[70,-150,-78,12.0],[76,-187,-100,12.5],
    [79,-217,-119,12.65],[79,-244,-126,12.7],[79,-285,-127,11.9],[82,-329,-126,11.35],
    [85,-373,-121,9.4],[87,-409,-113,6.45],[85,-446,-105,3.1],[83,-467,-102,.095]],.16,.41)
  slip(-1,[[69,-21,-38,.7],[66,-55,-44,2.2],[61,-88,-52,3.4],[60,-125,-64,3.45],
    [65,-166,-90,3.23],[69,-205,-115,3.2],[69,-242,-128,3.3],[68,-287,-128,3.36],
    [70,-328,-129,3],[73,-373,-123,2.35],[77,-413,-114,1.31],[75,-439,-110,.08]],-.23,.46)
  // Break the long silhouette with return strands. Shared rows and material
  // keep them in the same draw and in phase with their parent on a turn.
  slip(1,[[72,-131,-70,.4],[72,-173,-99,1.4],[73,-211,-122,1.6],[70,-261,-132,1.3],
    [68,-301,-131,.95],[70,-341,-128,.7],[72,-377,-125,.07]],.34,.39)
  slip(1,[[88,-303,-121,.6],[87,-349,-122,1.85],[86,-381,-117,1.54],
    [84,-427,-109,1.1],[81,-452,-102,.45],[77,-465,-99,.07]],-.19,.39)
  slip(-1,[[86,-207,-112,.6],[91,-244,-122,1.45],[93,-298,-123,1.7],
    [92,-346,-120,1.1],[95,-385,-117,.6],[96,-405,-111,.08]],.28,.39)
  join(fall)
  fall.bind()
}


/** Gently rake the loose layer back behind each ear. A cap-relative sheet
 * used to rotate through the torso during a cut. Only the upper section
 * belongs to the head; the lower follows the shoulder blades, independently
 * of the six swinging ribbons bound by the pin. */
export function sweepNape(cap:Object3D,leaf:Ink,join:(o:Object3D)=>void){
  const fall=new ShoulderFall(true)
  cap.add(fall)
  for(const s of [-1,1]){
    const draw=(keys:Key[],axis:number,bank:number,depth:number)=>
      leaf(fall,keys.map(([x,y,z,w])=>[s*x,y,z,w]),[s*axis,.1,1],depth,bank*s,'沉鬓',true)
    draw([[47,64,55,2],[66,24,44,16],[72,-16,53,20],[73,-65,68,22],
      [75,-109,91,22],[78,-147,119,21],[79,-181,138,20],[77,-230,151,19.4],
      [72,-281,152,17.5],[68,-334,149,14],[68,-376,144,10.6],
      [68+s*6,-412,141,5.4],[65+s*10,-449-12*s,142,.14]],.79,.29,.48)
    draw([[35,71,70,1.6],[51,26,65,15],[56,-19,72,21],[58,-67,85,23],
      [57,-114,106,24],[56,-161,133,22],[53,-204,153,23],[51,-251,161,21],
      [49,-309,159,19],[49,-366,155,16],[53,-410,147,11.3],
      [58,-461,142,6.1],[58-7*s,-481+16*s,143,.09]],.46,-.16,.49)
    draw([[27,66,85,2],[34,22,84,13],[36,-16,90,21],[34,-62,104,24],
      [30,-105,121,25],[28,-157,146,25],[28,-211,161,24],
      [26,-271,167,21],[29,-336,163,18.3],[28,-413,155,12.2],
      [22,-473,152,6.6],[26+s*8,-511-21*s,155,.11]],.27,.31,.52)
    draw([[81,-150,120,.24],[89,-185,136,2.4],[94,-237,149,3.1],
      [92,-286,149,2.7],[86,-330,147,1.9],[83,-374,145,1.3],[84,-391-9*s,144,.06]],.73,-.31,.39)
  }
  join(fall)
  fall.bind()
}
