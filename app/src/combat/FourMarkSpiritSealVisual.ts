import {AdditiveBlending,ConeGeometry,Color,BufferAttribute,BufferGeometry,DoubleSide,Group,Line,LineBasicMaterial,Mesh,MeshBasicMaterial,RingGeometry,SphereGeometry,Vector3,type Object3D} from 'three'
import {fourMarkTarget,type FourMarkSpiritSealCore} from './FourMarkSpiritSealCore'

const shades=[0xe699ff,0xff8d82,0xf7d18d,0xa4baff]
const green=0x7ddcbf
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export class FourMarkSpiritSealVisual{
 readonly root=new Group
 private readonly wing=new Group
 private readonly marks:Group[]=[]
 private readonly markMats:MeshBasicMaterial[]=[]
 private readonly shells:Mesh[]=[]
 private readonly band:Line[]=[]
 private readonly links:Line[]=[]
 private angle=0
 constructor(parent:Object3D){
  parent.add(this.root)
  this.root.name='大衍暂封 · 四枚在位'
  this.wing.name='化形天鹏 · 一对青羽'
  this.wing.position.set(0,1.3,.15);this.root.add(this.wing)
  const body=(color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
   const m=new Mesh(new SphereGeometry(1,18,14),new MeshBasicMaterial({color,toneMapped:false}));m.scale.set(sx,sy,sz);m.position.set(x,y,z);this.wing.add(m)
  }
  body(0x275a53,0,-.03,-.08,.35,.33,.56)
  body(0x5c9d83,0,.13,-.48,.195,.178,.26)
  body(0xe9bd70,.113,.17,-.55,.020,.023,.024);body(0xe9bd70,-.113,.17,-.55,.020,.023,.024)
  const beak=new Mesh(new ConeGeometry(.085,.24,10),new MeshBasicMaterial({color:0xd5a55a,toneMapped:false}));beak.rotation.x=-Math.PI*.54;beak.position.set(0,.10,-.74);this.wing.add(beak)
  const tail=new Mesh(new ConeGeometry(.20,.64,12),new MeshBasicMaterial({color:0x276251,toneMapped:false}));tail.rotation.x=Math.PI*.42;tail.position.set(0,-.14,.50);this.wing.add(tail)
  for(const side of [-1,1]){
   const g=new Group;this.wing.add(g);g.userData.flap=side;g.rotation.y=side*.06;g.scale.set(.88,1,1)
   const dark=new Color(0x284f4d),washed=new Color(0x64bc99),sheen=new Color(0xb0efd9)
   for(let i=0;i<12;i++){
    const s=i/11, x=i*.129+.08,y=.10+Math.sin(s*Math.PI*.77)*.57,length=.90+i*.087
    const pos:number[]=[],rgb:number[]=[]
    const rib=(j:number,lane:number)=>{
     const r=j/7,wide=Math.pow(Math.sin(Math.PI*r),.86)*(.171+s*.061)
     const featherY=y+lerp(.03+s*.026,.20-s*.21,r)+Math.sin(r*Math.PI)*.075
     const curled=.052*r+Math.pow(r,3)*.29+(lane===0?-.015:lane*.033)
     const col=dark.clone().lerp(washed,(1-Math.pow(1-r,1.4))*.84+(lane===0?.1:.02))
     col.lerp(sheen,lane===0?(.135+.34*Math.exp(-((r-.67)*(r-.67))*33)):r>.92?.12:.018)
     pos.push(side*(x+length*r),featherY+lane*wide,curled);rgb.push(col.r,col.g,col.b)
    }
    for(let j=0;j<7;j++)for(const l of [-1,0]){
     rib(j,l);rib(j+1,l);rib(j+1,l+1);rib(j,l);rib(j+1,l+1);rib(j,l+1)
    }
    const geo=new BufferGeometry();geo.setAttribute('position',new BufferAttribute(new Float32Array(pos),3));geo.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
    const mat=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false})
    const feather=new Mesh(geo,mat);feather.frustumCulled=false;g.add(feather)
   }
  }
  for(let i=0;i<4;i++){
   const g=new Group;g.name='妖王印记 '+(i+1);this.root.add(g);this.marks.push(g)
   const m=new MeshBasicMaterial({color:shades[i],transparent:true,side:DoubleSide,toneMapped:false,depthWrite:false,depthTest:false})
   this.markMats.push(m)
   const stamp=new Mesh(new RingGeometry(.113,.155,8+i*2),m);stamp.renderOrder=6;g.add(stamp)
   const icon=new Mesh(new RingGeometry(.048,.073,4+i),m);icon.rotation.z=i*.4;icon.renderOrder=6;g.add(icon)
   const shell=new Mesh(new SphereGeometry(.20,18,12),new MeshBasicMaterial({color:i%2?0xc4f6ec:green,transparent:true,depthTest:false,wireframe:true,opacity:0,depthWrite:false,toneMapped:false,blending:AdditiveBlending}));g.add(shell);this.shells.push(shell)
   const track=new BufferGeometry();track.setAttribute('position',new BufferAttribute(new Float32Array(24*3),3))
   const halo=new Line(track,new LineBasicMaterial({color:i%2?0xc4f6ec:green,transparent:true,opacity:0,depthWrite:false,depthTest:false,toneMapped:false,blending:AdditiveBlending}));halo.frustumCulled=false;g.add(halo);this.band.push(halo)
   const wire=new BufferGeometry();wire.setAttribute('position',new BufferAttribute(new Float32Array(17*3),3))
   const beam=new Line(wire,new LineBasicMaterial({color:shades[i],transparent:true,opacity:.6,depthWrite:false,toneMapped:false,blending:AdditiveBlending}));beam.frustumCulled=false;this.root.add(beam);this.links.push(beam)
  }
 }
 draw(core:FourMarkSpiritSealCore,peng:boolean,dt:number,selected=0){
  this.angle+=Math.max(0,Math.min(dt,.12))
  const t=this.angle,visibility=core.visibility,focus=core.channelVisual
  this.wing.visible=peng
  for(const g of this.wing.children)if(g.userData.flap)g.rotation.z=g.userData.flap*Math.sin(t*5.7)*.15
  for(let i=0;i<4;i++){
   const p=this.marks[i]!,v=visibility[i]??0,b=focus[i]??0
   const a=i*Math.PI/2+.51+t*.33, radius=.61,k=.84+i*.21
   p.position.set(Math.cos(a)*radius,k+Math.sin(t*3.2+i)*.056,Math.sin(a)*radius)
   p.rotation.y=a+.4;p.rotation.z=t*.33+i;p.scale.setScalar(selected===i&&peng?1.46:1)
   this.markMats[i]!.opacity=v*(selected===i?.99:.61)
   this.markMats[i]!.visible=v>.004
   const ready=Math.max(0,1-Math.abs(b-fourMarkTarget[i]!)*4.4)
   const veil=core.fieldMasked?1:peng?ready*.65:0
   const shell=this.shells[i]!
   ;(shell.material as MeshBasicMaterial).opacity=veil*.30
   shell.visible=veil>.006;shell.rotation.set(t,0,t*-.52+i)
   const halo=this.band[i]!, pos=halo.geometry.attributes.position!
   for(let q=0;q<pos.count;q++){
    const c=q/(pos.count-1)*Math.PI*2
    pos.setXYZ(q,.22*Math.cos(c),.22*Math.sin(c)*Math.cos(t+i),.22*Math.sin(c)*Math.sin(t+i))
   }
   pos.needsUpdate=true;(halo.material as LineBasicMaterial).opacity=veil*.82
   const beam=this.links[i]!,bp=beam.geometry.attributes.position!
   for(let q=0;q<bp.count;q++){
    const l=q/(bp.count-1), f=Math.sin(l*Math.PI)*.072
    bp.setXYZ(q,p.position.x*l+Math.sin(q*1.7+t*8+i)*f,1.17+(p.position.y-1.17)*l+Math.cos(q+t*6)*f,p.position.z*l)
   }
   bp.needsUpdate=true;(beam.material as LineBasicMaterial).opacity=v*(.36+.10*Math.sin(t*4+i))
  }
 }
 pose(pos:Vector3,yaw:number){this.root.position.copy(pos);this.root.rotation.y=-yaw}
 dispose(){
  this.root.traverse(o=>{if(o instanceof Mesh||o instanceof Line){o.geometry.dispose();(o.material as MeshBasicMaterial|LineBasicMaterial).dispose()}})
  this.root.removeFromParent()
 }
}

