import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,PI,min,max}=Math
const {smootherstep:s,lerp}=T.MathUtils
const finite=(p:T.Vector3)=>p&&Number.isFinite(p.x+p.y+p.z)
const FLOOR=24.012, PIN=.0008
const BAG_BACK=.043, MARK_BACK=.012
const centerY=FLOOR+PIN+(BAG_BACK+MARK_BACK)*.5
const groundX=-.47,groundZ=20.42
/** A fixed landmark for local cameras. The active pair is measured by pair(). */
export const RETURN_PLACE=v(groundX,centerY,groundZ)

function shape(parts:T.BufferGeometry[],input:T.BufferGeometry,hex:number){
  const g=input.index?input.toNonIndexed():input
  if(g!==input)input.dispose()
  g.deleteAttribute('uv')
  const c=new T.Color(hex),p=g.getAttribute('position')
  const tint=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++)tint.setXYZ(i,c.r,c.g,c.b)
  g.setAttribute('color',tint)
  parts.push(g)
}
function merge(parts:T.BufferGeometry[],back:number){
  const g=mergeGeometries(parts)
  for(const part of parts)part.dispose()
  g.computeBoundingBox()
  g.translate(0,0,-back-g.boundingBox!.min.z)
  g.computeBoundingBox()
  return g
}

// This is a closed slate-blue purse with a folded silk mouth, not the
// black pouch from a different encounter. No contents or inventory data.
function keepsake(compact:boolean){
  const parts:T.BufferGeometry[]=[]
  const small=compact?12:20
  const silk=new T.LatheGeometry([
    [0,-.076],[.023,-.072],[.043,-.060],[.057,-.038],[.060,-.012],
    [.053,.009],[.040,.031],[.028,.048],[.026,.057],[.033,.067],[.037,.078],[.028,.076],[0,.063]
  ].map(([x,y])=>new T.Vector2(x,y)),compact?32:56)
  const p=silk.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=Math.atan2(x,z)
    const fold=.035+.10*s(y,-.016,.041)
    const w=1+fold*cos(8*u+13*y)+.031*sin(5*u-19*y)
    p.setXYZ(i,x*w,y+.0019*sin(8*u)*s(y,.046,.070),z*w*.68)
  }
  silk.computeVertexNormals()
  shape(parts,silk,0x477597)
  const pale=0xddd1a4,moss=0x7bc3bc,trim=0x143958
  for(const y of [.046,.051,.056]){
    shape(parts,new T.TorusGeometry(.030,.0026,5,small).rotateX(PI/2)
      .scale(1,1,.70).translate(0,y,0),y===.051?moss:pale)
  }
  for(const sign of [-1,1]){
    const z=sign*.041
    const knot=(u:number,x:number,y:number,r:number,hex:number)=>{
      shape(parts,new T.TorusGeometry(u,r,5,small).translate(x,y,z),hex)
    }
    knot(.021,0,-.013,.003,trim)
    knot(.016,0,-.013,.0019,pale)
    shape(parts,new T.OctahedronGeometry(.011,0).scale(1,1,.47).translate(0,-.013,z),moss)
    for(const side of [-1,1]){
      const path=new T.CatmullRomCurve3([
        v(.021*side,.054,.016*sign),v(.025*side,.039,.021*sign),
        v(.013*side,.021,.031*sign),v(.004*side,.008,.041*sign)
      ])
      shape(parts,new T.TubeGeometry(path,compact?7:13,.00175,4,false),pale)
    }
  }
  shape(parts,new T.SphereGeometry(.007,small,7).translate(.030,.053,0),moss)
  const seam=new T.CatmullRomCurve3([
    v(.028,.052,0),v(.052,.040,0),v(.061,.006,.004),v(.062,-.037,.019)
  ])
  shape(parts,new T.TubeGeometry(seam,small,.0021,4,false),pale)
  shape(parts,new T.OctahedronGeometry(.0065).translate(.062,-.038,.019),pale)
  const object=new T.Mesh(merge(parts,BAG_BACK),new T.MeshStandardMaterial({
    vertexColors:true,roughness:.61,metalness:.07,emissive:0x101620
  }))
  object.name='蓝灰织袋 · 未启'
  return object
}

// Three branches of blue light, open circles, and a hollow knot. There
// is no external model; it is a small, inert token of the preceding glow.
function afterimage(compact:boolean){
  const parts:T.BufferGeometry[]=[]
  const n=compact?12:22
  const stroke=(curve:T.Vector3[],r:number,c:number)=>{
    shape(parts,new T.TubeGeometry(new T.CatmullRomCurve3(curve),n,r,compact?5:8),c)
  }
  const ring=(x:number,y:number,z:number,r:number,w:number,c:number)=>{
    shape(parts,new T.TorusGeometry(r,w,5,n).translate(x,y,z),c)
  }
  for(const side of [-1,1]){
    stroke([v(0,-.091,0),v(.004*side,-.059,.003*side),
      v(-.004*side,-.027,-.003*side),v(.005*side,-.002,0)],.0038,0x2260d0)
    stroke([v(.007*side,.009,0),v(.037*side,.024,-.004),
      v(.048*side,.043,0),v(.045*side,.076,.003)],.0049,0x267ded)
    stroke([v(.007*side,.009,.0045),v(.037*side,.024,.001),
      v(.048*side,.043,.0045),v(.045*side,.076,.007)],.0017,0xbbfaff)
    ring(.045*side,.079,.004,.005,.0025,0x65dfff)
  }
  stroke([v(0,.017,0),v(-.002,.053,0),v(0,.095,0)],.0064,0x2469d9)
  stroke([v(0,.017,.006),v(-.002,.053,.006),v(0,.095,.006)],.0023,0xb5faff)
  ring(0,.096,0,.005,.0021,0x65dfff)
  ring(0,.006,0,.014,.0046,0x285bc3)
  ring(0,.006,.004,.009,.002,0x7ce8ff)
  ring(0,-.096,0,.007,.0033,0x287ad3)
  shape(parts,new T.IcosahedronGeometry(.006,0).translate(0,.006,.006),0xcafcff)
  // Retain the three branches, swept prongs and hollow ferrule seen
  // before the rebound. Bake in a cool bevel, not a second live spell:
  // no new draw, scene light, changing highlight or pickup signal.
  const relief=merge(parts,MARK_BACK)
  const tone=relief.getAttribute('color'),normal=relief.getAttribute('normal')
  for(let i=0;i<tone.count;i++){
    const ridge=max(0,.82*normal.getZ(i)-.47*normal.getX(i)+.32*normal.getY(i))
    const glint=ridge**6
    const coat=.34+.71*ridge
    const dot=.11+.89*glint
    const r=tone.getX(i),g=tone.getY(i),b=tone.getZ(i)
    tone.setXYZ(i,r*coat+.056*glint,g*coat+.17*glint,b*(.72+.31*dot))
  }
  const object=new T.Mesh(relief,new T.MeshBasicMaterial({
    vertexColors:true,toneMapped:false
  }))
  object.name='蓝虹余形 · 三瓣'
  return object
}

// A soft shadow only while both objects lie flat. Keep it on the same
// unbroken tile as the two contact points, never under either actor.
function rest(){
  const geometry=new T.BufferGeometry()
  const pos:number[]=[],colour:number[]=[],idx:number[]=[]
  const seg=18
  for(let side=0;side<2;side++){
    const base=pos.length/3
    for(let ring=0;ring<3;ring++){
      for(let i=0;i<seg;i++){
        const a=2*PI*i/seg,r=ring===0?0:ring===1?.49:1
        pos.push((side?.122:-.122)+r*.087*cos(a),0,r*(side?.135:.106)*sin(a))
        colour.push(.012,.026,.044,ring===0?.61:ring===1?.43:0)
        if(ring<2){
          const x=base+ring*seg+i,y=base+ring*seg+(i+1)%seg
          idx.push(x,x+seg,y+seg)
          if(ring)idx.push(x,y+seg,y)
        }
      }
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colour,4))
  geometry.setIndex(idx)
  const object=new T.Mesh(geometry,new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexColors:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false
  }))
  object.name='双影 · 贴地'
  object.position.set(groundX,FLOOR+.0005,groundZ)
  object.renderOrder=2
  return object
}


// A penumbra around the blue threads only. No scene light, flash or pickup cue.
function aura(){
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthTest:true,depthWrite:false,
    forceSinglePass:true,toneMapped:false,uniforms:{power:{value:1}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float power;
      float edge(vec2 p,vec2 a,vec2 b){
        vec2 d=b-a;
        return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
      }
      void main(){
        vec2 p=vec2(abs(st.x),st.y);
        float h=edge(p,vec2(0.,-.090),vec2(0.,.092));
        h=min(h,edge(p,vec2(.044,.074),vec2(.046,.035)));
        h=min(h,edge(p,vec2(.046,.035),vec2(0.,.009)));
        float fade=1.-smoothstep(.002,.022,h);
        float center=1.-smoothstep(.004,.035,length(p-vec2(0.,.005)));
        gl_FragColor=vec4(.025,.36,1.,power*(.26*fade+.13*center));
      }`
  })
  const m=new T.Mesh(new T.PlaneGeometry(.155,.224),mat)
  m.name='余辉 · 蓝丝'
  m.position.z=.001
  m.renderOrder=3
  return m
}

export class HuanglongReturn {
  readonly bag
  readonly mark
  private readonly glow=aura()
  private readonly shade=rest()
  private readonly center=v()
  private readonly start=v(groundX,centerY,groundZ)
  private readonly right=v()
  private below=false
  private aloft=false
  private caught=false
  private spent=false
  constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
    this.bag=keepsake(compact)
    this.mark=afterimage(compact)
    this.mark.add(this.glow)
    this.reset()
    parent.add(this.bag,this.mark,this.shade)
  }
  get onGround(){return this.below}
  get held(){return this.aloft}
  get received(){return this.caught}
  pair(out:T.Vector3){return out.copy(this.center)}
  private reset(){
    this.below=this.aloft=this.caught=false
    this.bag.visible=this.mark.visible=this.shade.visible=false
    this.center.set(0,0,0)
  }
  update(raise:number,pass:number,hand:T.Vector3,catchAt:T.Vector3,clock:number){
    if(this.spent)return
    this.reset()
    if(raise<0||pass<0||!Number.isFinite(raise+pass+clock))return
    const x=min(1,raise)
    const y=x===1?min(1,pass):0
    if((x>0&&y<1&&!finite(hand))||(y>0&&!finite(catchAt)))return
    this.below=x===0
    this.aloft=x===1&&y===0
    this.caught=y===1
    this.bag.visible=this.mark.visible=true
    const a=s(x,0,1)
    const b=y===1?1:y-.11*sin(2*PI*y)
    const arc=4*b*(1-b)
    const lift=4*a*(1-a)
    // Height leaves the floor before the inward sweep. Once the second
    // palm receives the objects the old hand is not sampled again.
    if(this.caught)this.center.copy(catchAt)
    else if(x>0){
      this.center.lerpVectors(this.start,hand,s(x,.078,1))
      this.center.y=lerp(this.start.y,hand.y,a)+lift*(this.reduced?.097:.189)
      if(y>0)this.center.lerp(catchAt,b)
    }else this.center.copy(this.start)
    this.center.y+=.119*a+arc*(this.reduced?.25:.46)
    const heading=.68*a-.85*b
    const bank=this.reduced?0:.16*lift*sin(clock*4.31)-.21*arc
    const gap=lerp(.122,.084,a)+.012*arc
    this.right.set(cos(heading)*gap,(MARK_BACK-BAG_BACK)*.5*(1-a)+.012*bank,-sin(heading)*gap)
    const tilt=-PI*.5*(1-a)
    this.bag.position.copy(this.center).sub(this.right)
    this.mark.position.copy(this.center).add(this.right)
    this.bag.rotation.set(tilt-.81*a,heading+.06*a,-.09-.10*a+bank,'YXZ')
    this.mark.rotation.set(tilt-.99*a,heading-.06*a,.24-.117*a-bank,'YXZ')
    const highlight=this.reduced?0:.14*lift+.19*arc
    this.mark.material.color.setScalar(1+highlight)
    this.glow.material.uniforms.power.value=.89+highlight
    this.shade.visible=x<.24
    this.shade.material.opacity=1-s(x,0,.24)
  }
  dispose(){
    if(this.spent)return
    this.spent=true
    this.reset()
    for(const mesh of [this.glow,this.bag,this.mark,this.shade]){
      mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()
    }
  }
}
