import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {buildSync} from 'esbuild';

const load=(path=process.cwd())=>{
 const scope={exports:{}},files=['HuanglongThreads','HuanglongThunder','HuanglongLightning',
  'HuanglongLightningView','HuanglongLightningRules','HuanglongComet','HuanglongTruce',
  'HuanglongFlight','HuanglongLightningText','NascentWitnesses'];
 const sources=['export * as T from "three";',...files.map(s=>'export * from "./src/story/'+s+'";'),
  ...['CharacterSculptor','SkeletonAnimator','HuanglongPalm','HuanglongThunderAct','FaceIdentity','ClothSim'].map(s=>'export * from "./src/character/'+s+'";'),
  'export * from "./src/world/HuanglongField";',
  'export * from "./src/engine/CameraController";'].join('');
 const code=buildSync({stdin:{contents:sources,resolveDir:path,loader:'ts'},bundle:true,platform:'node',
  define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'},
  loader:{'.css':'empty'},format:'cjs',write:false}).outputFiles[0].text;
 new Function('module','require',code)(scope,createRequire(import.meta.url));
 return scope.exports;
};
const M=load(),base=process.env.QY_SHADE_BASE?load(process.env.QY_SHADE_BASE):null;
const {T,HuanglongThreads,lightningTime,lightningView,lightningText,netRadius,sampleNet,netCenter,inBlue}=M;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),record=(stage,elapsed,clock=elapsed)=>({stage,page:0,elapsed,clock});
const seen=(o)=>{ for(;o;o=o.parent)if(!o.visible)return false;return true; };
const faceName='墨影 · 凝成的额与颌',lipName='墨影 · 吐阴气的口',shadeName='网心 · 聚拢的墨影';
const receipt={mechanical:[],projected:[]};

for(const [compact,reduced] of [[false,false],[true,false],[true,true]])test('contact → shape → mouth-fed ribbons → silence: '+compact+'/'+reduced,()=>{
 const parent=new T.Group(),centre=v(13.24,37.25,-4.27);
 // An independent moving orientation must not move the actual brush
 // origins away from the mouth or the live weave coordinates.
 parent.position.set(-3,2,8);parent.rotation.y=.37;parent.scale.setScalar(1.21);
 const e=new HuanglongThreads(parent,reduced,compact),at=(t,stage='surge')=>{
  const q=record(stage,t,3+t),x=lightningTime(q);
  e.update(centre,x.pulse,x.pressure,x.closed,q.clock,x.boost);
  parent.updateMatrixWorld(true);return x;
 };
 const shade=parent.getObjectByName(shadeName),mouth=parent.getObjectByName('阴气起点 · 随头口位');
 const smoke=parent.getObjectByName('触网 · 化烟'),lines=parent.getObjectByName('飞丝 · 回护');
 assert.ok(shade&&mouth&&smoke&&lines);
 assert.ok(shade.getObjectByName(faceName)&&shade.getObjectByName(lipName));
 assert.equal(shade.children.filter(n=>n.name==='墨影 · 抱住渐拢的阴气').length,2);
 const low=reduced||compact,turns=low?52:88,count=low?2:3;
 at(0.2,'net');assert.equal(seen(shade),false);assert.equal(e.shielded,false);
 at(.87);assert.equal(seen(smoke),false);
 const first=at(.881);assert.ok(seen(smoke)&&!seen(shade)&&!e.recoil&&!e.shielded);
 const pos=smoke.geometry.getAttribute('position'),kn=sampleNet(v(),0,2/8,first.pressure,first.closed,0);
 assert.ok(v().fromBufferAttribute(pos,0).distanceTo(kn)<.001,'first smoke actually comes from the weave contact');
 at(1.845);assert.equal(seen(lines),false);assert.equal(seen(smoke),false);assert.equal(e.recoil,true);
 at(1.945);assert.ok(seen(shade)&&!seen(lines)&&!e.shielded,'remaining trails take shape before exhaling');
 const mouths=[];
 for(const t of [2.07,2.24,2.60,2.949,2.951,3.30]){
  const proof=at(t),line=lines.geometry,draw=line.drawRange;
  assert.ok(seen(shade)&&seen(lines)&&!seen(smoke));
  assert.equal(e.shielded,t>=2.95);assert.equal(draw.count,count*turns*6);
  const o=mouth.getWorldPosition(v());mouths.push(o);
  for(let j=0;j<count;j++){
   const from=line.index.getX(draw.start+6*turns*j),pa=line.getAttribute('position');
   assert.ok(lines.localToWorld(v().fromBufferAttribute(pa,from)).distanceTo(o)<5e-8,'not a frozen world position or the old texture slot');
   assert.ok(v().fromBufferAttribute(pa,from+2*turns).length()<netRadius(proof.pressure,proof.closed));
  }
  const inverse=shade.parent.matrixWorld.clone().invert();
  shade.traverseVisible(o=>{
   if(!o.isMesh)return;
   const xf=inverse.clone().multiply(o.matrixWorld),coords=o.geometry.getAttribute('position');
   for(let j=0;j<coords.count;j++)assert.ok(v().fromBufferAttribute(coords,j).applyMatrix4(xf).length()<netRadius(proof.pressure,proof.closed),
    'no body point leaks beyond the net even at full closure');
  });
 }
 assert.ok(mouths[0].distanceTo(mouths.at(-1))>.00055,'breath origin remains tied to the articulation, including reduced mode exhalation');
 at(1.34,'flare');assert.equal(e.cleared,false);
 at(1.35,'flare');assert.ok(e.cleared&&!seen(shade)&&!seen(lines)&&!e.shielded);
 at(0,'home');assert.ok(!e.cleared&&!seen(shade)&&!e.recoil&&!e.shielded);
 e.dispose();assert.equal(parent.children.length,0);
});

test('same subtitles as the physical order, no added Q, identity, or resource claim',()=>{
 const read=(t)=>{const row=[];lightningText(record('surge',t),(...x)=>row.push(...x));return row;};
 assert.match(read(.2)[1],/织成/);
 assert.match(read(1.15)[1],/撞上.*黑烟/);
 assert.match(read(1.90)[1],/聚出.*墨色形影/);
 assert.match(read(2.15)[1],/张口.*阴气.*护住/);
 assert.equal(read(1.90)[2],read(2.15)[2]);assert.doesNotMatch(read(2.15).join(' '),/· Q|掉血|消耗|扣除|胜利/);
});

const cameraSize=(w,h,reduced)=>{globalThis.innerWidth=w;globalThis.innerHeight=h;globalThis.matchMedia=()=>({matches:reduced})};
for(const [w,h,reduced] of [[1280,720,false],[720,450,false],[390,810,false],[320,568,true]])test('active close shot sees the gathered body through the terrain: '+w+'×'+h,()=>{
 cameraSize(w,h,reduced);
 const scene=new T.Scene(),field=M.createHuanglongField(scene,w<850,0,'gorge');
 try{
  const e=new HuanglongThreads(scene,reduced,w<850),c=new M.CameraController({colliders:field.colliders,ground:field.ground,terrain:field.terrain});
  const player={position:inBlue.clone(),yaw:0,mode:'ground',velocity:v()},shade=scene.getObjectByName(shadeName);
  c.setAspect(w/h);
  const solid=[];field.root.traverseVisible(o=>{if(o.isMesh&&[o.material].flat().some(m=>m.depthWrite&&!m.transparent))solid.push(o);});
  const ray=new T.Raycaster(),range=[];
  for(let i=0;i<=178;i++){
   const t=i/60,q=record('surge',t),x=lightningTime(q),shot=lightningView(q,w/h,reduced,inBlue,v());
   c.update(1/60,player,null,0,null,t,i===0,null,shot);
   e.update(netCenter,x.pulse,x.pressure,x.closed,q.clock,x.boost);
   if(![130,136,146,162,177].includes(i))continue;
   field.update(netCenter.x,netCenter.z,t,0);scene.updateMatrixWorld(true);
   const hmesh=shade.getObjectByName(faceName),lip=shade.getObjectByName(lipName);
   assert.ok(seen(shade));
   const points=[],head=hmesh.getWorldPosition(v()),mouth=lip.localToWorld(v(0,0,.91));
   shade.traverseVisible(o=>{
    if(o.isMesh){const a=o.geometry.getAttribute('position');for(let j=0;j<a.count;j++)points.push(v().fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld).project(c.camera));}
   });
   const headP=head.clone().project(c.camera),lipP=mouth.clone().project(c.camera);
   const lo=Math.min(...points.map(p=>p.y)),hi=Math.max(...points.map(p=>p.y));
   assert.ok(hi-lo>.10&&lo>-.57&&hi<.92&&Math.abs(headP.x)<.70&&Math.abs(lipP.y)<.61,
    'recognizable body fits over bottom controls, not a distant sphere '+JSON.stringify({lo,hi,w,h,t}));
   for(const target of [head,mouth]){
    ray.set(c.camera.position,target.clone().sub(c.camera.position).normalize());
    ray.far=c.camera.position.distanceTo(target)-.022;
    assert.ok(!ray.intersectObjects(solid,false).some(hit=>seen(hit.object)),'terrain does not cover the head or mouth');
   }
   const visibleParts=[];shade.traverseVisible(o=>{if(o.isMesh&&o!==lip)visibleParts.push(o);});
   ray.far=c.camera.position.distanceTo(mouth)-.002;
   // Aim at the visible front of the actual mouth, not a text or camera-space marker.
   assert.ok(!ray.intersectObjects(visibleParts,false).length,'mouth is not buried inside its head or shoulders '+JSON.stringify({w,h,t}));
   range.push([t,Math.round((hi-lo)*.5*h)]);
  }
  receipt.projected.push({w,h,reduced,pixels:range});
  e.dispose();
 }finally{field.dispose();scene.clear();}
});

function flow(B,w,h,reduced,dt,firstSide){
 const {T,HuanglongLightning,makeSupportingRole,marks,redSeat,blackSeat,
  CharacterSculptor,SkeletonAnimator,HuanglongPalm,poseHuanglongThunderBody,faceRigs,ClothSim,
  lightningTime,netCenter,inBlue,LightningProgress}=B;
 const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),root=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true});
 const palette={coat:0x474f53,cloth:0x373644,trim:0xbca672,skin:0xb99575,hair:0x2a2529};
 const spawn=(label,at)=>{const who=makeSupportingRole(label,palette,mat,false,false,18);who.root.position.copy(at);root.add(who.root);return who;};
 const heroPos=inBlue.clone(),actors={hero:heroPos,shadow:spawn('shadow',blackSeat),caster:spawn('caster',redSeat),
  lu:spawn('lu',marks[1]),elder:spawn('ma',marks[2]),tall:spawn('tall',v(-3.76,56.51,-38.40))};
 const art=new HuanglongLightning(root,reduced,w<950,actors);
 const body=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 body.setCranialRig(faceRigs.han,false);body.useRiverProfile(true);body.setLifeStage('journey');body.wearCut('nascent');root.add(body.root);
 const animator=new SkeletonAnimator(body,()=>heroPos.y,'weighted-ground-v2'),hand=new HuanglongPalm(body),cloth=new ClothSim(body);
 const p={position:heroPos,velocity:v(),yaw:0,health:100,qi:100,maxHealth:100,maxQi:100,stamina:100,maxStamina:100,mode:'ground',invulnerable:0};
 const pointA=v(),pointB=v(),camera=new T.PerspectiveCamera(44,w/h,.05,400);
 const gate=new LightningProgress(),q=record('net',0,0);
 const first={},events=[],phases=new Set(),initial={health:p.health,qi:p.qi,stamina:p.stamina,mode:p.mode};
 assert.equal(gate.press(q),false);gate.begin();
 let changed=0;
 for(let i=0;i<Math.ceil(33/dt);i++){
  const f=art.duel.frame;let drive=0;
  if(f.phase==='warning'||f.phase==='lash'){
   const side=q.stage==='surge'?f.side:firstSide;
   if(f.lateral*side<1.48)drive=side;
  }
  const live=art.advance(q,dt,[drive,0]);phases.add(q.stage+':'+live.phase);
  // As in the frame driver, only public rule receipts/commands trigger transitions.
  if((q.stage==='net'||q.stage==='surge')&&gate.aim(q)){
   assert.ok(gate.press(q));events.push([q.stage,'Q',i,Math.round(q.elapsed*1e5)/1e5]);
   q.stage=q.stage==='net'?'surge':'flare';q.elapsed=0;changed++;
  }else if(gate.ready(q)){
   events.push([q.stage,'F',i,Math.round(q.elapsed*1e5)/1e5]);q.stage='home';q.elapsed=0;changed++;
  }else if(gate.finished(q)){
   events.push([q.stage,'F',i,Math.round(q.elapsed*1e5)/1e5]);break;
  }
  art.prepare(q);
  p.velocity.copy(q.stage==='home'?v():art.duel.frame.velocity);
  p.yaw=Math.atan2(netCenter.x-heroPos.x,heroPos.z-netCenter.z);body.root.position.copy(heroPos);body.root.rotation.y=Math.PI-p.yaw;
  animator.update(dt,p,null,q.clock,false,p.velocity.lengthSq()<.04);
  if(q.stage==='home')hand.reset();
  else{
   const x=lightningTime(q);
   hand.pose(x.pulse,x.pressure,x.closed,q.clock,x.boost);poseHuanglongThunderBody(body,q,art.duel.frame);
  }
  cloth.update(dt,p,q.clock);if(q.stage!=='home')hand.palms(pointA,pointB);
  const shot=art.view(q,w/h);camera.fov=shot.fov;camera.updateProjectionMatrix();camera.position.copy(shot.eye);camera.lookAt(shot.focus);
  art.render(q,pointA,pointB,camera);
  for(const [key,flag] of Object.entries(art.proof)){
   const id=q.stage+':'+key;if(flag===true&&first[id]===undefined)first[id]=i;
  }
  // Primary playback consumes only the advancing, current proof.
  q.elapsed+=dt;q.clock+=dt;gate.read(q,art.proof);
 }
 assert.equal(changed,3,JSON.stringify({events,first,phases:[...phases]}));
 assert.deepEqual(events.map(row=>row.slice(0,2)),[['net','Q'],['surge','Q'],['flare','F'],['home','F']]);
 assert.deepEqual({health:p.health,qi:p.qi,stamina:p.stamina,mode:p.mode},initial);
 for(const stage of ['net','surge'])for(const phase of ['warning','lash','settling','ready'])assert.ok(phases.has(stage+':'+phase));
 art.dispose();mat.dispose();root.clear();
 return {events,first,phases:[...phases]};
}
for(const [w,h,reduced,dt,side] of [[1280,720,false,1/60,-1],[390,810,false,1/30,1],[320,568,true,1/45,-1]])
 test('directed net fixture: existing two Q and two F gates still use motion and real mesh receipts (+ optional exact-base comparison) '+w+'×'+h,()=>{
  cameraSize(w,h,reduced);
  const a=flow(M,w,h,reduced,dt,side);
  if(base)assert.deepEqual(a,flow(base,w,h,reduced,dt,side),'all gates and first proof frames must be identical to sealed b2b4255');
  receipt.mechanical.push({w,h,reduced,side,compared:!!base,...a});
 });
test.after(()=>{if(process.env.QY_SHADE_RECEIPT)writeFileSync(process.env.QY_SHADE_RECEIPT,JSON.stringify(receipt,null,2)+'\n');});
