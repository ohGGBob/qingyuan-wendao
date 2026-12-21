import * as T from 'three'
import type {PeacockSilkRules} from './PeacockSilkRules'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const palette=[0x54bff6,0x5bc98c,0xffdd74,0xf58f8d,0xa08cf2];
const shade=(c:number,m=.27)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:.42});
const glow=(c:number)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
const sphere=new T.SphereGeometry(1,14,9),tip=new T.ConeGeometry(1,1,8),rod=new T.CylinderGeometry(1,1,1,7),loop=new T.RingGeometry(.83,1,44);
const axisY=V(0,1,0),tmp=V(),delta=V(),mid=V();
function orb(root:T.Object3D,mat:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,g:T.BufferGeometry=sphere){
 const m=new T.Mesh(g,mat);root.add(m);m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
}
function join(mesh:T.Mesh,a:T.Vector3,b:T.Vector3,r:number){
 delta.subVectors(b,a);const d=delta.length();mesh.position.copy(mid.addVectors(a,b).multiplyScalar(.5));
 if(d>1e-5)mesh.quaternion.setFromUnitVectors(axisY,delta.multiplyScalar(1/d));mesh.scale.set(r,Math.max(.0001,d),r);
}
class CourtPeacock{
 readonly root=new T.Group();readonly wings=[new T.Group(),new T.Group()];
 private readonly spread=new T.Group();private readonly neck=new T.Group();
 constructor(parent:T.Object3D,name:string,blue:number,gold:number,big:number){
  parent.add(this.root);this.root.name=name;this.root.scale.setScalar(big);
  this.root.add(this.spread,this.neck,...this.wings);
  const breast=shade(blue),rim=shade(gold,.44),black=shade(0x102a36),face=shade(0xd4e7df,.1);
  orb(this.root,breast,0,1,.08,.54,.62,.90).rotation.x=.28;
  orb(this.root,black,0,.84,-.42,.39,.42,.61);
  this.neck.position.set(0,1.17,.53);
  orb(this.neck,breast,0,.38,.06,.22,.70,.25).rotation.x=.39;
  orb(this.neck,breast,0,.94,.31,.234,.3,.279);
  orb(this.neck,face,0,.99,.50,.18,.10,.14);
  const beak=orb(this.neck,rim,0,.916,.652,.105,.29,.101,tip);beak.rotation.x=Math.PI*.54;
  for(const x of [-.18,.18])orb(this.neck,black,x,1.035,.466,.055,.062,.066);
  for(let i=-2;i<=2;i++){
   const crest=orb(this.neck,rim,i*.055,1.30,.26-i*i*.015,.023,.32,.02,rod);
   crest.rotation.z=-i*.16;orb(this.neck,breast,i*.085,1.47,.267-i*i*.018,.05,.076,.029);
  }
  for(let wi=0;wi<2;wi++){
   const dir=wi?-1:1,w=this.wings[wi];w.position.set(.39*dir,1.13,-.05);
   orb(w,breast,dir*.43,.03,.034,.74,.15,.45);
   for(let i=0;i<9;i++){
    const g=new T.Group();w.add(g);g.position.set(dir*(.46+i*.085),-.052,-.024-i*.072);
    g.rotation.y=dir*(-.60+i*.128);
    const a=orb(g,shade(palette[i%5],.42),dir*.62,0,-.14,.79+i*.061,.055,.17);
    a.rotation.y=.20*dir;orb(g,rim,dir*(1.30+i*.052),0,-.27,.10,.04,.08);
   }
  }
  this.spread.position.set(0,.92,-.59);
  this.spread.rotation.x=.66;
  for(let i=0;i<17;i++){
   const g=new T.Group();this.spread.add(g);g.rotation.z=(i-8)*.113;
   const L=2.52-.10*Math.abs(i-8);
   orb(g,rim,0,L*.54,0,.047,L,.038,rod);
   orb(g,shade(palette[i%5],.40),0,L*.78,0,.117,.54,.035);
   orb(g,shade(0x1b725a),0,L*1.03,.014,.229,.37,.043);
   orb(g,rim,0,L*1.05,.052,.152,.239,.026);
   orb(g,shade(0x124b70),0,L*1.08,.077,.095,.166,.023);
   orb(g,face,0,L*1.105,.096,.032,.058,.013);
   // Ocella remain visible when the gameplay camera sees the rear of the fan.
   orb(g,rim,0,L*1.05,-.037,.126,.202,.022);
   orb(g,shade(0x155b7a),0,L*1.08,-.058,.084,.135,.02);
   orb(g,face,0,L*1.104,-.073,.027,.044,.011);
  }
 }
 place(p:T.Vector3,yaw:number,t:number,flare:number){
  this.root.position.copy(p);this.root.rotation.y=yaw;
  this.wings[0].rotation.z=.12+.30*flare+Math.sin(t*5.6)*(.07+.19*flare);
  this.wings[1].rotation.z=-this.wings[0].rotation.z;
  this.spread.rotation.x=.58-.43*flare+.04*Math.sin(t*3);
  this.spread.rotation.z=Math.sin(t*2.05)*.037;
  this.neck.rotation.y=.06*Math.sin(t*1.4);this.neck.rotation.x=.03*Math.sin(t*1.9);
 }
}
export class PeacockSilkVisual{
 readonly root=new T.Group();readonly hero:CourtPeacock;readonly rival:CourtPeacock;
 private readonly rings:T.Mesh[]=[];private readonly shafts:T.Mesh[]=[];private readonly strands:T.Mesh[]=[];
 private readonly flakes:T.Mesh[]=[];private readonly eyes:T.Mesh[]=[];private readonly shell:T.Mesh[];
 private readonly cuts=Array.from({length:9},()=>new T.Vector4());
 private readonly sheet:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
 private readonly a=V();private readonly b=V();private readonly puff=V();
 private readonly mats:ReadonlyArray<T.MeshBasicMaterial>=palette.map(glow);
 constructor(scene:T.Object3D){
  scene.add(this.root);this.root.name='五色孔雀 · 两重霞光';
  this.sheet=new T.Mesh(new T.PlaneGeometry(4.8,2.8),new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
   uniforms:{puncture:{value:this.cuts},fade:{value:1},clock:{value:0}},
   vertexShader:'varying vec2 st; void main(){st=(uv-.5)*vec2(4.8,2.8);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 st;uniform vec4 puncture[9];uniform float fade;uniform float clock;
    void main(){float rim=0.;float removed=0.;
     for(int i=0;i<9;i++){vec4 q=puncture[i];float d=length((st-q.xy)*vec2(1.,1.25));
      removed=max(removed,q.w*(1.-smoothstep(q.z*.80,q.z,d)));
      rim=max(rim,q.w*(1.-smoothstep(.013,.055,abs(d-q.z))));
     }float edge=1.-smoothstep(.76,1.,length(st/vec2(2.45,1.4)));
     float undulate=sin(st.x*4.3+st.y*9.6-clock*7.);
     vec3 color=.61+.39*cos(vec3(0.,2.1,4.2)+(st.x*.61-st.y*1.25)*4.1+clock*.94);
     float a=fade*edge*((1.-removed)*(.12+.16*max(0.,undulate))+.58*rim);
     if(a<.012)discard;gl_FragColor=vec4(color+rim*.27,a);}
   `}));this.root.add(this.sheet);
  this.hero=new CourtPeacock(this.root,'韩立所化五色孔雀',0x356571,0xba8648,.88);
  this.rival=new CourtPeacock(this.root,'奕姓老者 · 五光圣禽',0x1a765a,0xbba257,1.09);
  for(let j=0;j<5;j++)this.rings.push(orb(this.root,this.mats[j].clone(),0,0,0,1,1,1,loop));
  for(let i=0;i<9;i++){
   const m=this.mats[i%5].clone();
   this.shafts.push(orb(this.root,m,0,0,0,1,1,1,rod));this.eyes.push(orb(this.root,m,0,0,0,.09,.21,.09,tip));
   this.strands.push(orb(this.root,this.mats[(i+2)%5].clone(),0,0,0,1,1,1,rod));
   for(let j=0;j<2;j++)this.flakes.push(orb(this.root,this.mats[(i+j)%5].clone(),0,0,0,.05,.08,.05,tip));
  }
  this.shell=this.mats.map(m=>orb(this.root,m.clone(),0,0,0,1,1,1,loop));
 }
 update(r:PeacockSilkRules,p:T.Vector3,yaw:number,t:number){
  const state=r.phase,flared=state!=='human'&&state!=='missed';
  const forward=r.distance?r.axis:tmp.set(Math.sin(yaw),0,-Math.cos(yaw));
  const tilt=Math.atan2(forward.x,forward.z);
  this.hero.root.visible=flared;this.hero.place(p,tilt,t,(state==='wave'||state==='filaments')?1:.42);
  this.sheet.visible=state==='wave'||state==='perforated'&&r.effectAge<.56;
  if(this.sheet.visible){
   r.point(r.wave,0,1.58,this.sheet.position);
   this.sheet.rotation.set(0,tilt,0);
   const u=this.sheet.material.uniforms;u.clock.value=t;u.fade.value=state==='wave'?1:Math.max(0,1.0-r.effectAge*1.55);
   for(let i=0;i<9;i++){const a=r.arrows[i];this.cuts[i].set(-(a?.lane??0),(a?.height??0)-.20,.14+.22*Math.min(.75,r.effectAge),a?.breached?1:0);}
  }
  const targetYaw=r.distance?tilt+Math.PI:Math.atan2(p.x-r.rival.x,p.z-r.rival.z);
  this.rival.place(r.rival,targetYaw,t+.32,state==='wave'||state==='perforated'?.88:.36);
  for(let j=0;j<5;j++){
   const ring=this.rings[j],m=ring.material as T.MeshBasicMaterial;
   ring.visible=state==='wave'||state==='perforated'&&r.effectAge<.50;
   r.point(Math.max(0,r.wave-j*.43),0,1.62,ring.position);
   ring.rotation.set(0,tilt,0);ring.scale.set(1.3+j*.24,1.46+j*.095,1);
   m.opacity=(.10+j*.065)*(state==='perforated'?.43:1);
   const w=this.shell[j];w.visible=state==='binding'||state==='absorbed'&&r.effectAge<1.8||state==='feathered'&&r.setupAge<.55;
   w.position.copy(state==='feathered'?p:r.rival).add(V(0,1.45+j*.094,0));w.rotation.set(.88+j*.26,tilt+.88*j+t*.073,0);
   w.scale.setScalar(1.23+j*.16);(w.material as T.MeshBasicMaterial).opacity=state==='absorbed'?.93/(1+2*r.effectAge):state==='feathered'?Math.max(0,.71-r.setupAge*1.18):.10;
  }
  for(let i=0;i<9;i++){
   const arrow=r.arrows[i],shaft=this.shafts[i],head=this.eyes[i],strand=this.strands[i];
   const active=!!arrow&&r.incoming&&!arrow.broken&&!r.done;
   shaft.visible=head.visible=active;strand.visible=false;
   this.flakes[i*2].visible=this.flakes[i*2+1].visible=false;
   if(!arrow)continue;
   const y=1.38+arrow.height;
   r.point(arrow.d,arrow.lane,y,this.a);r.point(arrow.d+.62,arrow.lane,y,this.b);
   if(active){join(shaft,this.a,this.b,.024);head.position.copy(this.a);head.quaternion.setFromUnitVectors(axisY,tmp.copy(r.axis).negate());}
   if(state==='filaments'||state==='binding'){
    strand.visible=state==='binding'||!arrow.broken;
    const d=state==='binding'?r.filament:Math.min(r.filament,arrow.d);
    r.point(.15,arrow.lane*.64,1.61,this.puff);r.point(d,arrow.lane*(state==='binding'?.40:1),y,this.b);
    join(strand,this.puff,this.b,state==='binding'?.021:.029);
   }
   if(arrow.broken&&(state==='filaments'||state==='turnBack'&&r.effectAge<.32)){
    for(let j=0;j<2;j++){
     const f=this.flakes[i*2+j];f.visible=true;f.position.copy(this.a);
     f.position.addScaledVector(r.side,(j-.5)*r.effectAge*2.2);f.position.y+=.24-r.effectAge*.62;
     f.rotation.set(t*4,.77*i,t*3);(f.material as T.MeshBasicMaterial).opacity=.84-r.effectAge;
    }
   }
  }
 }
}
