import {CircleGeometry,Group,LatheGeometry,MathUtils,Mesh,MeshBasicMaterial,MeshStandardMaterial,Scene,TorusGeometry,Vector2,Vector3} from 'three'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import type {BargainDialogue,BargainRole} from './WardBargainRules'

type Shot={eye:Vector3;focus:Vector3;shot:string;fov:number;blend:number;allowReduced:boolean}
const ease=MathUtils.smoothstep

/** This small item is a prop, never the player's green vial or an inventory item.
 * The lamp and console belong to the room; the new object is allocated once. */
export class LampStillLife{
 private group=new Group()
 private porcelain=new Group()
 private table=new Vector3()
 private contact=new MeshBasicMaterial({color:0x301713,transparent:true,opacity:.43,depthWrite:false})
 constructor(scene:Scene,offset:Vector3){
  this.group.name='西灯案 · 作保的瓷瓶'
  this.table.set(-3.788,4.911,-50.982).add(offset)
  this.group.position.copy(this.table)
  const clay=new MeshStandardMaterial({color:0xd2e5da,roughness:.26,metalness:.045})
  const cobalt=new MeshStandardMaterial({color:0x244956,roughness:.41})
  const gold=new MeshStandardMaterial({color:0xa68549,metalness:.39,roughness:.34})
  const profile=[[0,0],[28,0],[30,4],[29,9],[39,39],[43,67],[42,79],[37,91],[22,104],[17,114],[16,133],[20,136],[20,143],[17,145],[13,143],[13,115],[0,103]]
  const vase=new Mesh(new LatheGeometry(profile.map(([r,h])=>new Vector2(r*.001,h*.001)),36),clay)
  vase.receiveShadow=vase.castShadow=true
  this.porcelain.add(vase)
  for(const [r,h,t] of [[29,5,1.4],[36,29,1.2],[37,32,.7],[41,82,1],[39,88,1.6],[18,113,1],[20,140,1.2]]){
   const rim=new Mesh(new TorusGeometry(r*.001,t*.001,5,36),h===140||h===32?gold:cobalt)
   rim.rotation.x=Math.PI/2;rim.position.y=h*.001;this.porcelain.add(rim)
  }
  const contact=new Mesh(new CircleGeometry(.041,28),this.contact)
  contact.rotation.x=-Math.PI/2;contact.position.y=.001
  this.group.add(this.porcelain,contact);this.group.visible=false;scene.add(this.group)
 }
 hide(){this.group.visible=false}
 get heldAt(){return this.group.position}
 sample(s:BargainDialogue|undefined,reduced:boolean,yan?:CharacterSculptor){
  if(yan&&s?.part===102&&s.index<3){
   // Anchor to the moving hand after the sleeve gesture. The next cut goes
   // to Li's reaction instead of sliding an unheld bottle across the room.
   const palm=yan.parts.arms[1].hand
   palm.localToWorld(this.group.position.set(-.048,-.059,-.011))
   this.group.position.y-=.048
   this.porcelain.position.y=0;this.porcelain.rotation.z=.058
   this.contact.opacity=0;this.group.visible=true
   return
  }
  if(!s||s.page!=='porcelain'&&s.page!=='promise'){this.hide();return}
  this.group.visible=true
  this.group.position.copy(this.table)
  const t=s.page==='porcelain'&&!reduced?s.age:1
  const lift=1-ease(t,0,.46)
  this.porcelain.position.y=.24*lift
  this.porcelain.rotation.z=-.082*lift
  this.contact.opacity=.46*(1-lift)
 }
}

/** The cast already exists. Layer brief looks over the normal expression;
 * no permanent morph writes, no new actors or change to player footing. */
export function bargainGlance(r:BargainDialogue,id:BargainRole){
 if(r.page==='reach'||r.page==='alone')return id==='li'?'yan':id==='yan'?'li':null
 if(r.page==='hush'&&id==='fengwu')return 'caihuan'
 if(r.page==='nod')return id==='li'?'yan':id==='yan'?'li':null
 if(r.page==='caihuan'&&id==='caihuan')return r.age<.6?'li':'wang'
 if(r.page==='first'&&id==='yan')return 'li'
 return null
}
export function bargainTense(r:BargainDialogue,id:BargainRole){
 return id==='yan'&&r.page==='ultimatum'||
  (id==='fengwu'||id==='yuzhu'||id==='caihuan')&&r.part===99&&r.index>=2&&r.index<9
}
export function bargainReaction(r:BargainDialogue,id:BargainRole,a:CharacterSculptor,reduced:boolean){
 const t=r.age,h=a.parts.head
 if(r.page==='caihuan'&&id==='caihuan'){
  const look=ease(t,.43,.87)
  h.rotation.y+=reduced?0:.29*(2*look-1)
  a.setEyeLead(.65*(look-.5),.04)
 }else if(r.page==='fengwu'&&id==='fengwu'){
  a.parts.chest.rotation.z-=.037
  if(!reduced)h.rotation.z+=.009*Math.sin(t*24)*(1-ease(t,.63,1.41))
  a.followLid(.06)
 }else if(r.page==='relieved'&&id==='caihuan'){
  const grin=ease(t,.06,.49)*(1-.61*ease(t,.82,1.49))
  if(!reduced)h.rotation.z-=.14*grin
  a.followLid(.24*grin)
  if(a.skin.uniforms.smile)a.skin.uniforms.smile.value=.64*grin
 }else if(r.page==='first'&&id==='yan'&&!reduced){
  h.rotation.x-=.17*ease(t,.36,.73)*(1-ease(t,.73,1.13))
  a.followLid(.45*ease(t,.36,.73)*(1-ease(t,.73,1.13)))
 }
}

export function suretyGesture(r:BargainDialogue,id:BargainRole,a:CharacterSculptor,reduced:boolean){
 if(id==='yan'&&r.index<=2){
  const {arm,elbow,hand}=a.parts.arms[1]
  const extend=r.page==='reach'?1-ease(r.age,.23,.78):r.page==='assent'?ease(r.age,0,.66):0
  const k=reduced?.5:extend
  arm.rotation.set(.35+.57*k,.12,.045)
  elbow.rotation.set(1.55-.85*k,.07,.23)
  hand.rotation.set(-.46,.15,.13)
 }else if(id==='li'&&r.index<4){
  const {arm,elbow}=a.parts.arms[0]
  const k=reduced?.62:r.page==='reach'?ease(r.age,.04,.63):r.page==='reclaim'?1-ease(r.age,.02,.72):1
  arm.rotation.x+=.68*k;arm.rotation.z+=.19*k
  elbow.rotation.x+=.34*k
 }
}

export function frameBargain(r:BargainDialogue,s:Shot,offset:Vector3,at:Vector3,tall:boolean,steady:boolean,held?:Vector3){
 const shot=steady?'hall':r.current.shot
 const {eye,focus}=s
 s.shot='parley-'+shot
 switch(shot){
  case 'held':
   focus.copy(held??offset).sub(offset);focus.y+=.089
   eye.copy(focus).add(new Vector3(-.39,.207,.53))
   s.fov=tall?51:34;break
  case 'han':
   focus.copy(at).sub(offset).add(new Vector3(0,1.51,0))
   eye.copy(focus).add(new Vector3(r.part>=101?1.16:-.83,.12,r.part>=101?-.61:-1.64))
   s.fov=tall?62:44;break
  case 'sisters':
   eye.set(-2.49,5.60,tall?-50.42:-51.14);focus.set(-2.52,5.29,-52.72);s.fov=tall?96:64;break
  case 'fengwu':
   eye.set(-2.65,5.39,-51.54);focus.set(-2.17,5.26,-52.71);s.fov=tall?61:38;break
  case 'caihuan':
   eye.set(-.97,5.43,-51.42);focus.set(-1.1,5.26,-52.68);s.fov=tall?62:39;break
  case 'li':
   eye.set(-5.17,5.54,-49.85);focus.set(-4.59,5.26,-51.25);s.fov=tall?65:43;break
  case 'liu':
   eye.set(-2.88,5.49,-49.51);focus.set(-3.21,5.27,-50.89);s.fov=tall?65:44;break
  case 'yan':
   eye.set(-2.18,5.52,-49.64);focus.set(-1.60,5.28,-51.11);s.fov=tall?64:42;break
  case 'bottle':
   eye.set(-3.405,5.208,-50.743);focus.set(-3.793,4.999,-50.996);s.fov=tall?49:34;break
  default:
   eye.set(tall?-2.50:-3.71,5.82,-46.55);focus.set(-2.49,5.10,-51.48);s.fov=tall?77:54
 }
 eye.add(offset);focus.add(offset)
 return s
}
