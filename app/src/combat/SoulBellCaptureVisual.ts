import {
 AdditiveBlending,BackSide,BufferGeometry,Color,CircleGeometry,ConeGeometry,CylinderGeometry,TorusGeometry,DoubleSide,Float32BufferAttribute,Group,
 Line,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,ShaderMaterial,SphereGeometry,Vector3,
} from 'three';
import {soulBellCaptureTuning,type SoulBellCaptureCore} from './SoulBellCaptureCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const clip=(x:number)=>Math.max(0,Math.min(1,x));
const r0=soulBellCaptureTuning.latticeRadius;
const τ=Math.PI*2;
const flat=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:DoubleSide});
const line=(color:number,opacity:number)=>new LineBasicMaterial({color,opacity,transparent:true,depthWrite:false});
/** The shadow lattice has nine independent points; it never teleports the
 * player itself. The visual renderer is a pure projection of the scene. */
export class SoulBellCaptureVisual{
 readonly root=new Group();
 readonly rupture=new Group();
 readonly lattice=new Group();
 readonly bell=new Group();
 readonly aura=new Group();
 readonly enclosure=new Group();
 readonly sweep=new Group();
 readonly cauldron=new Group();
 readonly lotus=new Group();
 readonly opponent=new Group();
 private readonly sleeve=new Group();
 private readonly threads=new BufferGeometry();
 private readonly seals=new BufferGeometry();
 private readonly coil=new BufferGeometry();
 private readonly threadsMat=line(0x74798d,.72);
 private readonly sealMat=line(0x5f596f,.86);
 private readonly coilMat=line(0x9893a8,.58);
 private readonly threadsLine=new LineSegments(this.threads,this.threadsMat);
 private readonly sealSketch=new LineSegments(this.seals,this.sealMat);
 private readonly fissureRim=new Line(this.coil,this.coilMat);
 private readonly veil=new ShaderMaterial({
  transparent:true,depthWrite:false,side:DoubleSide,
  uniforms:{clock:{value:0}},
  vertexShader:'varying vec2 vp; void main(){vp=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`
   uniform float clock;varying vec2 vp;
   float bend(float y){return .17*sin(3.8*y+clock*.97)+.053*sin(17.0*y-clock*2.2);}
   void main(){
    vec2 p=vp;
    float q=abs(p.x-bend(p.y));
    float w=.89*pow(max(0.0,1.0-p.y*p.y),.64)*(.63+.23*sin(p.y*5.0+1.1)+.13*sin(p.y*13.0-clock*.75));
    float inside=(1.0-smoothstep(w*.85,w+.07,q))*smoothstep(.017,.12,w);
    float spine=(1.0-smoothstep(.02,.09,q))*(1.0-abs(p.y))*.15;
    float vapor=.46+.56*sin(9.8*p.y-5.0*p.x+1.3*sin(5.0*p.x+p.y*9.0)+clock*2.0);
    float edge=exp(-pow((q-w)*24.0,2.0))*inside;
    vec3 rgb=vec3(.011,.012,.027)+edge*vec3(.083,.099,.116)+max(vapor,0.0)*vec3(.021,.025,.035)+spine*vec3(.13,.12,.18);
    gl_FragColor=vec4(rgb,inside*.97);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
 });
 private readonly shadow=new Mesh(new CircleGeometry(1,48),this.veil);
 private readonly shell=new Mesh(new SphereGeometry(12,28,18),new ShaderMaterial({
  side:BackSide,transparent:true,depthWrite:false,uniforms:{ink:{value:new Color(0x0a151d)}},
  vertexShader:'varying vec3 vd;void main(){vd=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`uniform vec3 ink; varying vec3 vd;void main(){
   float h=clamp(vd.y*.7+.42,0.0,1.0);
   float wisps=.70+.3*sin(vd.x*33.0+5.0*sin(11.0*vd.z)) * sin(vd.z*25.0+vd.y*6.0);
   vec3 color=ink*mix(1.10,.44,h)*(1.0+.17*wisps);
   gl_FragColor=vec4(color,mix(.76,.97,h));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
 }));
 private readonly surface=new Mesh(new RingGeometry(.96,1,42),flat(0x50475e,.58));
 private readonly rim=new Mesh(new RingGeometry(.94,1,44),flat(0xa9a59d,.43));
 private readonly gold=new Mesh(new RingGeometry(.92,1,42),flat(0xe3be69,.48));
 private readonly bellSkin=new MeshStandardMaterial({color:0x29282a,roughness:.62,metalness:.46});
 private readonly soundRings:Mesh<RingGeometry,MeshBasicMaterial>[]=[];
 private disposed=false;
 constructor(scene:{add(g:Group):unknown}){
  scene.add(this.root);
  this.root.name='千魂铃前场 · 独立试演';
  this.root.add(this.rupture,this.lattice,this.bell,this.aura,this.enclosure,this.sweep,this.cauldron,this.lotus,this.opponent);
  this.rupture.add(this.shadow,this.fissureRim);this.lattice.add(this.surface,this.threadsLine,this.sealSketch);
  for(const g of [this.threads,this.seals,this.coil])g.setAttribute('position',new Float32BufferAttribute(new Float32Array((g===this.coil?49:128)*3),3));
  this.fissureRim.frustumCulled=this.threadsLine.frustumCulled=this.sealSketch.frustumCulled=false;
  this.surface.rotation.x=-Math.PI/2;
  const bronze=new MeshStandardMaterial({color:0x536d61,roughness:.56,metalness:.44,emissive:0x253e35,emissiveIntensity:.26});
  const copper=new MeshStandardMaterial({color:0xa88c56,metalness:.53,roughness:.55,emissive:0x342609});
  const add=(group:Group,mesh:Mesh,x:number,y:number,z:number)=>{
   group.add(mesh);mesh.position.set(x,y,z);return mesh;
  };
  add(this.cauldron,new Mesh(new CylinderGeometry(.47,.31,.49,12,2),bronze),0,.35,0);
  const edge=add(this.cauldron,new Mesh(new TorusGeometry(.46,.036,7,25),copper),0,.595,0);edge.rotation.x=Math.PI/2;
  add(this.cauldron,new Mesh(new CylinderGeometry(.24,.49,.092,12),bronze),0,.632,0);
  add(this.cauldron,new Mesh(new SphereGeometry(.085,11,7),copper),0,.701,0);
  for(let i=0;i<3;i++){
   const a=i*τ/3;
   add(this.cauldron,new Mesh(new CylinderGeometry(.062,.091,.27,8),bronze),.29*Math.cos(a),.13,.29*Math.sin(a));
  }
  for(const side of [-1,1]){
   const handle=add(this.cauldron,new Mesh(new TorusGeometry(.15,.026,6,18,Math.PI*1.5),copper),.49*side,.43,0);
   handle.rotation.z=side*Math.PI*1.4;
  }
  for(let i=0;i<12;i++){
   const a=i*τ/12,petal=add(this.lotus,new Mesh(new SphereGeometry(1,13,9),flat(i%2?0xfde094:0xcc9b39,.79)),.28*Math.cos(a),.12,.28*Math.sin(a));
   petal.scale.set(.31,.069,.108);petal.rotation.y=-a;petal.rotateZ(.27+i%2*.13);
  }
  add(this.lotus,new Mesh(new SphereGeometry(.13,12,9),flat(0xffdf79,.86)),0,.07,0);
  const robe=new MeshStandardMaterial({color:0x546072,roughness:.72,emissive:0x262731,emissiveIntensity:.46});
  const skin=new MeshStandardMaterial({color:0xc8c5ba,roughness:.8,emissive:0x322119,emissiveIntensity:.42});
  const hair=new MeshStandardMaterial({color:0x242929,roughness:.82});
  add(this.opponent,new Mesh(new ConeGeometry(.225,.63,14),robe),0,.07,0).rotation.x=Math.PI;
  add(this.opponent,new Mesh(new SphereGeometry(.142,16,13),skin),0,.419,.021).scale.set(.91,1.14,.83);
  add(this.opponent,new Mesh(new SphereGeometry(.145,16,12),hair),0,.496,-.017).scale.set(.99,.81,.83);
  add(this.opponent,new Mesh(new SphereGeometry(.07,11,9),hair),0,.613,-.029).scale.set(.70,1.2,.73);
  add(this.opponent,new Mesh(new ConeGeometry(.084,.32,9),robe),-.205,.205,.052).rotation.z=-.52;
  this.opponent.add(this.sleeve);this.sleeve.position.set(.16,.24,.04);
  add(this.sleeve,new Mesh(new ConeGeometry(.072,.28,8),robe),.094,-.02,0).rotation.z=Math.PI*.57;
  add(this.sleeve,new Mesh(new SphereGeometry(.058,9,7),skin),.238,.015,.014);
  for(const side of [-1,1]){
   add(this.opponent,new Mesh(new SphereGeometry(.024,9,6),flat(0x23242a,.89)),side*.051,.429,.133).scale.set(1,.46,.44);
   add(this.opponent,new Mesh(new SphereGeometry(.031,9,6),hair),side*.051,.464,.129).scale.set(1,.25,.38);
  }
  const cap=new Mesh(new ConeGeometry(.29,.45,16,2,true),this.bellSkin);
  const joint=new Mesh(new SphereGeometry(.074,10,8),flat(0xae8b5b,1));joint.position.y=.26;
  cap.scale.set(1,1,1);this.bell.add(cap,joint);
  for(let i=0;i<4;i++){
   const m=flat(0x9986b2,.34);m.blending=AdditiveBlending;
   const ring=new Mesh(new RingGeometry(.93,1,40),m);ring.rotation.x=-Math.PI/2;ring.visible=false;
   this.bell.add(ring);this.soundRings.push(ring);
  }
  this.gold.rotation.x=this.rim.rotation.x=-Math.PI/2;
  this.aura.add(this.gold,this.rim);
  const wave=new Mesh(new RingGeometry(.88,1,44),flat(0xc7cbd7,.53));wave.rotation.x=-Math.PI/2;this.sweep.add(wave);
  this.enclosure.add(this.shell);this.shell.position.y=1.4;this.shell.renderOrder=-10;
  for(let i=0;i<10;i++){
   const a=i*τ/10,m=new Mesh(new ConeGeometry(.11,1.55+.15*Math.cos(i),9,1),flat(0x60586f,.32));
   m.position.set(4.8*Math.cos(a),-.04,4.8*Math.sin(a));m.rotation.z=.1*Math.sin(i*2);this.enclosure.add(m);
  }
  for(const g of [this.rupture,this.lattice,this.bell,this.aura,this.enclosure,this.sweep,this.cauldron,this.lotus,this.opponent])g.visible=false;
 }
 update(r:SoulBellCaptureCore,player:Vector3,facing:number){
  if(this.disposed||!Number.isFinite(facing)||!Number.isFinite(player.x+player.y+player.z))return;
  const t=r.elapsed, age=r.lifePhase;this.veil.uniforms.clock.value=t;
  const outside=r.phase==='outside',sealed=r.phase==='sealed',opened=r.opening>0;
  this.bell.visible=(r.phase!=='idle'&& !outside&&!sealed);
  this.bell.position.copy(r.adversary).add(V(.42,1.42,.19));
  this.opponent.visible=this.bell.visible&&r.phase!=='pulled';
  this.opponent.position.copy(r.adversary).add(V(-.02,1.02+.09*Math.sin(3*t),.10));
  this.opponent.rotation.y=Math.atan2(player.x-r.adversary.x,player.z-r.adversary.z);
  const pulseAge=t-(r.events.filter(e=>e.cause==='bellPulse').at(-1)?.time??-3);
  this.sleeve.rotation.z=.58*Math.max(0,1-pulseAge/.29);
  const props=r.phase!=='idle'&&!outside;
  this.cauldron.visible=this.lotus.visible=props;
  const dx=Math.cos(facing),dz=Math.sin(facing);
  this.cauldron.position.copy(player).add(V(-dx*1.30,.28+.065*Math.sin(2.8*t),-dz*1.30));
  this.lotus.position.copy(player).add(V(dx*1.12,.81+.08*Math.cos(2.3*t),dz*1.12));
  this.cauldron.rotation.y=.64*t;this.lotus.rotation.y=-.71*t;

  this.bell.rotation.z=.16*Math.sin(t*8)*clip(r.opening+.3);
  const tolls=r.events.filter(e=>e.cause==='bellPulse');
  for(let i=0;i<this.soundRings.length;i++){
   const ring=this.soundRings[i],pulse=tolls.at(-(i+1));
   const age=pulse?t-pulse.time:1;
   ring.visible=age>=0&&age<.79;const radius=.22+1.7*age;
   ring.scale.setScalar(radius);ring.position.y=-.55-.26*age;ring.material.opacity=.42*Math.max(0,1-age/.79);
  }
  this.rupture.visible=opened&&!outside;
  this.rupture.position.copy(r.adversary).lerp(r.center,.16).add(V(0,2.20,0));
  this.rupture.rotation.y=facing;
  const closing=r.phase==='pulled'?1-clip(age/.57):sealed?0:1;
  const scale=.22+r.opening*.99;
  this.rupture.scale.set(Math.max(.018,closing*scale),.28+r.opening*1.68,1);
  const o=this.coil.getAttribute('position');
  // Keep the brighter torn edge on the actual ink envelope, not an empty oval.
  for(let i=0;i<=48;i++){
   const a=τ*i/48, y=Math.cos(a),left=Math.sign(Math.sin(a));
   const w=.89*Math.pow(Math.max(0,1-y*y),.64)*(.63+.23*Math.sin(y*5+1.1)+.13*Math.sin(y*13-t*.75));
   const x=.17*Math.sin(3.8*y+t*.97)+.053*Math.sin(17*y-t*2.2);
   o.setXYZ(i,x+(left||1)*w,y,.014+Math.sin(a*6+t)*.019);
  }
  this.coilMat.opacity=sealed?.16:.39;
  o.needsUpdate=true;
  this.lattice.visible=r.phase==='threads'||r.phase==='lattice';
  this.lattice.position.copy(r.center);this.lattice.position.y+=.036;
  const stable=r.phase==='lattice',progress=stable?1:clip(age/soulBellCaptureTuning.latticeEnds);
  this.surface.visible=stable;this.surface.scale.setScalar(r0);
  const sparse=this.threads.getAttribute('position'),seal=this.seals.getAttribute('position');
  let n=0,k=0;
  for(let i=0;i<r.blackThreads.length;i++){
   const at=r.blackThreads[i],next=r.blackThreads[(i+1)%r.blackThreads.length];
   const angle=Math.atan2(at.z-r.center.z,at.x-r.center.x),dist=Math.hypot(at.x-r.center.x,at.z-r.center.z);
   for(let j=0;j<6;j++){
    const a=j/6,b=(j+1)/6;
    for(const u of [a,b]){
     const φ=angle+(1-progress)*.39+t*.31+u*.20;
     const q=dist+.072*Math.sin(8*u+t*2+i);
     sparse.setXYZ(n++,q*Math.cos(φ),.12+u*(at.y-r.center.y)+.22*Math.sin(i*.7+t+u*4),q*Math.sin(φ));
    }
   }
   if(stable){
    seal.setXYZ(k++,at.x-r.center.x,.08,at.z-r.center.z);
    seal.setXYZ(k++,next.x-r.center.x,.08,next.z-r.center.z);
    const inner=.49+.072*Math.sin(i*2);
    seal.setXYZ(k++,at.x-r.center.x,.08,at.z-r.center.z);
    seal.setXYZ(k++,inner*(next.x-r.center.x),.08,inner*(next.z-r.center.z));
   }
  }
  this.threadsLine.visible=!stable;
  this.threads.setDrawRange(0,n);this.seals.setDrawRange(0,k);
  sparse.needsUpdate=seal.needsUpdate=true;
  this.aura.visible=r.aura&&!outside&&!sealed&&r.phase!=='pulled';
  this.aura.position.copy(player);
  this.rim.position.y=1.12+.17*Math.sin(8*t);
  this.gold.position.y=.42+.13*Math.cos(7*t);
  this.rim.scale.setScalar(.47+.06*Math.sin(9*t));
  this.gold.scale.setScalar(.61+.075*Math.sin(4*t));
  const sw=r.events.find(e=>e.cause==='sweepTooLate'),a=sw?t-sw.time:Infinity;
  this.sweep.visible=a<.46&&!outside;
  if(sw){this.sweep.position.copy(sw.world).add(V(0,.53,0));this.sweep.scale.setScalar(.25+4.1*Math.min(a,.46));}
  this.enclosure.visible=r.transferConfirmed&&(r.phase==='pulled'||sealed);
  this.enclosure.position.copy(r.chamber);
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  const seen=new Set<object>();
  this.root.traverse(node=>{
   if(!(node instanceof Mesh||node instanceof Line))return;
   if(!seen.has(node.geometry)){seen.add(node.geometry);node.geometry.dispose()}
   for(const m of Array.isArray(node.material)?node.material:[node.material]){
    if(!seen.has(m)){seen.add(m);m.dispose()}
   }
  });
  this.root.removeFromParent();
 }
}
