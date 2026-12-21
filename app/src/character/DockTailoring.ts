import * as T from 'three'
import type {PortraitRole} from './PortraitPerformance'
import {woven} from './PortraitMaterials'

type PortRole='dockBroker'|'dockStrongman'|'coveredPorter'
export function isPortRole(role?:PortraitRole):role is PortRole{
  return role==='dockBroker'||role==='dockStrongman'||role==='coveredPorter'
}
type At=(u:number,v:number)=>T.Vector3
export type Atelier={
  patch:(nx:number,ny:number,sample:At,closed?:boolean)=>T.BufferGeometry
  mesh:(node:T.Object3D,g:T.BufferGeometry,mat:T.Material,x?:number,y?:number,z?:number)=>T.Mesh
  loft:(node:T.Object3D,mat:T.Material,r:[number,number,number,number?][],div?:number,fold?:number)=>T.Mesh
  strip:(node:T.Object3D,mat:T.Material,p:number[][],width:number,depth:number,thin?:boolean,ax?:T.Vector3)=>T.Mesh
  join:(node:T.Object3D)=>void
}
const {PI,sin,cos,max,pow,sqrt}=Math,tau=PI*2
const {lerp:mix,smoothstep:smooth}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

/** Local pattern cutting. All panels live on the torso bone, not in world
 * space. Spare the original shirt surface under the jacket and harness. */
export function dockJacket(role:PortRole,chest:T.Object3D,fabric:T.Material[],
  surface:(angle:number,y:number,pad:number)=>T.Vector3,{patch,mesh,strip,join}:Atelier){
  const [coat,shadow,linen,band,bronze]=fabric
  const g=new T.Group();chest.add(g)
  if(role==='dockBroker'){
    g.name='里外两襟 · 对扣短褂'
    // Indigo half-coat. The cut arches a little away from the waist; the
    // narrow braid follows its facing and the rows of staggered toggles.
    const edge=(v:number)=>.082+.054*(1-v)**3+.864*smooth(v,.47,1)
    const panel=(side:number,u:number,v:number,pad=0)=>{
      const a=side*mix(edge(v),PI,u)
      const y=mix(.082+.008*sin(1.5*a+.41)+.005*cos(2*a),.506+.012*cos(a),v)
      return surface(a,y,.021+.0026*cos(7*a-3*v)+.0016*sin(13*a+2*v)+pad)
    }
    for(const side of [-1,1]){
      mesh(g,patch(42,28,(u,v)=>panel(side,u,v)),shadow)
      mesh(g,patch(5,28,(u,v)=>panel(side,u*.039,v,.004)),band)
      mesh(g,patch(3,28,(u,v)=>panel(side,.028+u*.006,v,.005)),linen)
      mesh(g,patch(42,2,(u,v)=>panel(side,u,v*.028,.003)),band)
      for(let j=0;j<4;j++){
        const y=.157+.059*j,lean=.019*cos(4.3*j)
        mesh(g,patch(15,3,(u,v)=>{
          const a=.314*u*side
          return surface(a,y+lean*.18*u+.006*v,.036+.0018*sin(PI*v))
        }),bronze)
        const p=surface(.273*side,y+.0025+lean*.15,.036)
        const knot=mesh(g,new T.TorusGeometry(.0064,.0026,5,10),bronze)
        knot.position.copy(p);knot.rotation.y=-.27*side
        if(side===1){
          const clasp=mesh(g,new T.CylinderGeometry(.0033,.0044,.024,7),band)
          clasp.position.copy(surface(.025,y+.002,.041));clasp.rotation.z=.23
        }
      }
    }
  }else if(role==='dockStrongman'){
    g.name='压线肩袢 · 货担铜扣'
    // Coarse cross-body cloth with a ring fastening and folded return edge.
    const span=(u:number,v:number,pad=0)=>{
      const y=.049+.46*v,theta=-.998+2.136*v+.107*v*v
      const a=theta+(u-.5)*(.628-.173*sin(PI*v))
      return surface(a,y,.024-.027*smooth(v,.92,1)+.0021*sin(14*u+v)+.003*sin(PI*u)+pad)
    }
    mesh(g,patch(14,34,span),band)
    for(const s of [0,1]){
      mesh(g,patch(2,34,(u,v)=>span(s?1-.13*u:u*.13,v,.0025)),shadow)
      mesh(g,patch(2,34,(u,v)=>span(s?1-.132-.024*u:.132+.024*u,v,.003)),bronze)
      for(let j=0;j<18;j++){
        mesh(g,patch(2,1,(u,v)=>span((s?.943:.057)+.017*u,(j+.32+.34*v)/18,.004)),linen)
      }
    }
    const clasp=mesh(g,new T.TorusGeometry(.028,.0047,7,24),bronze)
    clasp.position.copy(span(.5,.628,.009));clasp.rotation.y=-.21
    const tongue=mesh(g,new T.CylinderGeometry(.0031,.0041,.057,8),shadow)
    tongue.position.copy(span(.50,.628,.012));tongue.rotation.z=-.668
  }else{
    g.name='水雾里 · 荷衣与系绳'
    const cape=(u:number,v:number,pad=0)=>{
      const k=.141+.137*(1-v),a=mix(k,tau-k,u)
      const h=sin(a),z=cos(a),t=smooth(v,.34,1)
      const pleat=(.007*sin(18*a-.52*v)+.0044*sin(11*a+.88*v)+.0015*cos(33*a+v))*(1-.94*t)
      const y=mix(.242+.093*z+.01*sin(3*a)+.006*sin(9*a),.573-.017*z,v)
      const w=.328-.215*t-.019*v+pleat+pad
      const d=.165-.067*t-.009*v+pleat+pad
      return V(h*w,y,-z*d)
    }
    mesh(g,patch(122,18,cape),coat)
    mesh(g,patch(122,3,(u,v)=>cape(u,.061*v,.002)),shadow)
    mesh(g,patch(122,2,(u,v)=>cape(u,.060+.007*v,.0021)),band)
    for(const bar of [.131,.149]){
      mesh(g,patch(122,2,(u,v)=>cape(u,bar+v*.006,.0016)),band)
    }
    for(const side of [-1,1]){
      mesh(g,patch(3,18,(u,v)=>cape(side===-1?u*.008:1-u*.008,v,.0031)),shadow)
      strip(g,shadow,[[side*.056,.444,-.166],[side*.024,.419,-.168],
        [side*.014,.412,-.171],[side*.035,.33,-.165],[side*.058,.25+side*.015,-.149]],.003,.0019,true)
    }
    mesh(g,new T.TorusGeometry(.013,.0037,5,12),bronze,0,.417,-.171)
    mesh(g,new T.OctahedronGeometry(.009,1),band,0,.417,-.171)
  }
  join(g)
}

function plaitedReed(){
  const m=woven('#756957'),original=m.onBeforeCompile
  m.name='雨笠 · 箬叶与竹篾'
  m.customProgramCacheKey=()=> 'qy-plait-1'
  m.onBeforeCompile=(s,r)=>{
    original.call(m,s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float a=atan(loom.x,-loom.z),r=length(loom.xz);
      float reed=a*76.+.46*sin(41.*r);
      float weftR=418.*r+.31*sin(26.*a);
      float ribs=smoothstep(.67,.99,cos(23.*a));
      float fine=1.-smoothstep(1.2,4.3,max(fwidth(reed),fwidth(weftR)));
      diffuseColor.rgb*=.86+.21*ribs+.089*sin(11.*a)+fine*(.066*sin(weftR)+.106*cos(reed));
      diffuseColor.rgb*=.77+.25*smoothstep(-.02,.18,loom.y);
      if(!gl_FrontFacing)diffuseColor.rgb*=.44;
    `)
  }
  return m
}

/** Hair-local mounts survive the same yaw, nod and LOD changes as the skull.
 * No duplicated hat in the arrival controller, and no separate LOD skeleton. */
export function dockHeadwear(role:PortRole,hair:T.Object3D,w:number,fabric:T.Material[],
  {patch,mesh,loft,strip,join}:Atelier){
  const [coat,shadow,,band,bronze]=fabric
  const g=new T.Group();hair.add(g)
  if(role==='coveredPorter'){
    g.name='低斗笠 · 竹篾与箬'
    const material=plaitedReed()
    const crown=(u:number,v:number,depth=0)=>{
      const a=tau*u,r=.001+.301*v
      const n=.0025*cos(23*a)+.0017*sin(13*a+1.1)+.0014*cos(6*a)
      const arch=.191-.17*pow(v,1.27)+.004*sin(v*PI*2)
      const y=arch+(.0078*sin(a+1.54)+n)*v*v-.037*cos(a)*v+depth
      return V((r+n*v*v*.4)*sin(a),y,-r*cos(a)*1.016+.005)
    }
    mesh(g,patch(138,27,crown,true),material)
    mesh(g,patch(138,2,(u,v)=>crown(u,.989+.011*v,-.005*v),true),shadow)
    for(const t of [.13,.41,.699,.949,.987]){
      mesh(g,patch(138,2,(u,v)=>crown(u,t+v*.01,.0011+.0012*sin(v*PI)),true),t<.15?shadow:bronze)
    }
    for(let s=0;s<23;s++){
      mesh(g,patch(2,16,(u,v)=>crown((s+.04+.067*u)/23,.04+.933*v,.00083+.0017*sin(u*PI))),bronze)
    }
    loft(g,shadow,[[.172,.064,.066,.005],[.19,.039,.04,.005],[.198,.028,.03,.005],[.199,.001,.001,.005]],27)
    for(const s of [-1,1]){
      strip(g,shadow,[[s*.117,.082,-.003],[s*.095,-.022,-.029],
        [s*.066,-.08,-.063],[s*.047,-.126,-.052],[s*.033,-.161,-.019]],.0038,.0014)
    }
  }else{
    const broker=role==='dockBroker'
    g.name=broker?'偏结幞巾 · 折布':'褐巾 · 束额'
    const scarf=broker?shadow:band
    const crown=(u:number,v:number,pad=0)=>{
      const a=tau*u
      const off=broker?.0115*sin(a-.65):.0043*sin(a+.92)
      const y=.009+.021*cos(a)+v*(broker?.041:.033)+off+.0038*sin(3*a+1.3*v)
      const r=.006+.0027*sin(PI*v)+.0028*cos(6*a+v)+pad
      const sphere=sqrt(max(.01,1-pow((y-.007)/.156,2)))
      return V(w*sin(a)*(.092+r)*sphere,y,.005-cos(a)*(.118+r)*sphere)
    }
    mesh(g,patch(44,8,crown,true),scarf)
    mesh(g,patch(44,3,(u,v)=>crown(u,.14+.19*v+.083*sin(2*PI*u),.0021),true),broker?coat:shadow)
    mesh(g,patch(44,2,(u,v)=>crown(u,.65+.043*v+.066*cos(2*PI*u),.0013),true),bronze)
    if(broker){
      const cap=(u:number,v:number,pad=0)=>{
        const a=tau*u,arc=v*1.569,t=1-cos(arc)
        const puff=(1+.017*cos(8*a-.41*v))*(1+.087*sin(PI*v))
        const r=cos(arc)*puff
        return V(.024*t+w*(.091+pad)*r*sin(a),.035+.132*sin(arc)+.004*cos(3*a)*(1-v),
          .009+.019*t-(.117+pad)*r*cos(a))
      }
      mesh(g,patch(64,16,cap,true),shadow)
      for(let i=0;i<8;i++){
        mesh(g,patch(3,16,(u,v)=>cap((i+.02*u)/8,v,.0018)),band)
      }
      const stud=mesh(g,new T.TorusGeometry(.0092,.0032,6,12),bronze,.032,.034,-.111)
      stud.rotation.y=-.29
    }else{
      loft(g,shadow,[[.101,.041,.056,.032],[.142,.047,.047,.042],[.167,.036,.030,.048],[.174,.007,.007,.052]],20,.014)
      loft(g,band,[[.138,.051,.05,.042],[.15,.048,.046,.044]],18)
    }
    for(const i of [-1,1]){
      const side=broker?-.069:.062
      strip(g,scarf,[[side,.032,.058],[side*1.13,.026,.084],[side*1.14,.009,.096],
        [side*1.17+.012*i,-.046+.018*i,.112],[side*1.06+.022*i,-.093+.023*i,.107]],.017,.003,true)
    }
  }
  join(g)
}

