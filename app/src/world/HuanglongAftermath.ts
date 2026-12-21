import * as T from 'three';
import type {HuanglongField} from './HuanglongField';
import {brokenCourts,FRONT_COURTS,type RuinSite} from './HuanglongRuinedKeep';
import {jadeReturn,jadeStage,RETURN_END} from './HuanglongJadeReturn';
import {ashResidue} from './HuanglongAshResidue';
import type {SiegeMistCue} from './HuanglongSiegeVista';

// A separate, reversible view of the summit for the opening of 736.
// It only owns scenery. No chapter transition, hit, actor, inventory,
// collision barrier or save is driven from this module.
type Batch=T.Mesh<T.BufferGeometry,T.Material>;
type Segment=Readonly<{lo:number;hi:number}>;
const owner=new WeakMap<T.Group,object>();

function batch(root:T.Group,name:string){
 const mesh=root.children.find(m=>m.name===name);
 if(!(mesh instanceof T.Mesh)||mesh.geometry.index||Array.isArray(mesh.material))
  throw new Error('Unexpected summit batch: '+name);
 return mesh as Batch;
}

// One compact, contiguous block per storeyed keep in the existing colour
// batches. Only those four runs are omitted. Isolated ornament faces and
// later banner-pole runs inside a footprint are *not* removed. Author a
// new index view; do not cut, scale, move, or recolour any old vertex.
function footprint(p:T.BufferAttribute,site:RuinSite,lamp:boolean):Segment{
 const {x,z,w,d}=site;
 let start=-1,longest=0,lo=-1;
 for(let j=0;j<=p.count;j+=3){
  const fits=j<p.count&&
   Math.abs((p.getX(j)+p.getX(j+1)+p.getX(j+2))/3-x)<w+1.80&&
   Math.abs((p.getZ(j)+p.getZ(j+1)+p.getZ(j+2))/3-z)<d+1.72;
  if(fits){
   if(start<0)start=j;
  }else if(start>=0){
   if(j-start>longest){longest=j-start;lo=start}
   start=-1;
  }
 }
 // Fail closed on incompatible mountain assets instead of silently
 // deleting part of a screen, apron, banner, or rear court.
 if(lo<0||longest<(lamp?540:1300))throw new Error('Missing front pavilion');
 const hi=lo+longest;
 if(!lamp&&(
  Math.abs(p.getX(lo)-(x-w-.25))>.001||Math.abs(p.getZ(lo)-(z-d-.25))>.001||
  Math.abs(p.getY(lo+2)-p.getY(lo)-3.32)>.001
 ))throw new Error('Pavilion has no stone base');
 // Leave the plinth and its original cap precisely where the old tower was.
 return {lo:lo+(lamp?0:72),hi};
}

function remnant(original:Batch,ranges:Segment[]){
 const attributes=original.geometry.attributes;
 const p=attributes.position;
 const ordered=[...ranges].sort((a,b)=>a.lo-b.lo);
 const count=p.count-ordered.reduce((n,r)=>n+r.hi-r.lo,0);
 const ix=p.count>65535?new Uint32Array(count):new Uint16Array(count);
 let to=0,from=0;
 for(const cut of ordered){
  if(cut.lo<from||cut.hi>p.count)throw new Error('Pavilion ranges overlap');
  for(;from<cut.lo;from++)ix[to++]=from;
  from=cut.hi;
 }
 for(;from<p.count;from++)ix[to++]=from;
 const g=new T.BufferGeometry();
 // Immutable source attributes, distinct local index. They are detached
 // again on release so the main scene keeps its GPU buffers and VAO.
 for(const k of Object.keys(attributes))g.setAttribute(k,attributes[k]);
 g.setIndex(new T.BufferAttribute(ix,1));
 g.boundingBox=original.geometry.boundingBox?.clone()??null;
 g.boundingSphere=original.geometry.boundingSphere?.clone()??null;
 const m=new T.Mesh(g,original.material);
 m.name=original.name+' · 留存';
 m.castShadow=original.castShadow;m.receiveShadow=original.receiveShadow;
 m.renderOrder=original.renderOrder;
 return m;
}

function detach(m:Batch){
 m.removeFromParent();
 for(const k of Object.keys(m.geometry.attributes))m.geometry.deleteAttribute(k);
 m.geometry.dispose();
}

export class HuanglongAftermath{
 readonly root=new T.Group();
 private readonly court;
 private readonly lamps;
 private readonly carved;
 private readonly sea;
 private ashes?:ReturnType<typeof ashResidue>;
 private readonly sources:T.Object3D[];
 private readonly previous:boolean[]=[];
 private active=false;
 private dead=false;
 private value=0;
 private open=false;
 private shut=false;

 constructor(private field:HuanglongField,reduced:boolean,compact:boolean){
  const parent=field.root;
  const main=batch(parent,'琼台 · 警钟厅与楼阁群');
  const sparks=batch(parent,'灯火 · 门柱与阵纹');
  const source=parent.children.find(o=>o.name==='黄龙山 · 护山绿雾');
  const layers=source?.children.slice()??[];
  const first=layers[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>|undefined;
  const tile=first?.material?.uniforms?.currents?.value;
  if(layers.length!==3||!tile?.isTexture)throw new Error('Missing mountain mist');
  const rear=FRONT_COURTS.map(site=>footprint(main.geometry.getAttribute('position') as T.BufferAttribute,site,false));
  const lights=FRONT_COURTS.map(site=>footprint(sparks.geometry.getAttribute('position') as T.BufferAttribute,site,true));
  this.sources=[main,sparks,...layers];
  this.court=remnant(main,rear);this.lamps=remnant(sparks,lights);
  this.root.name='前山 · 阵前余烬';this.root.visible=false;
  this.root.add(this.court,this.lamps);
  this.carved=brokenCourts(this.root,main.material,field.terrain,compact);
  this.sea=jadeReturn(this.root,tile,reduced,compact);
  parent.add(this.root);
 }
 get cleared(){return this.active&&this.open}
 get closed(){return this.active&&this.shut}
 get density(){return this.active?this.value:0}
 get ruined(){return this.active?FRONT_COURTS.length:0}

 private restore(){
  if(!this.active)return;
  this.root.visible=false;
  this.sea.update(0,0,false,0);
  this.sources.forEach((s,i)=>s.visible=this.previous[i]);
  this.previous.length=0;
  owner.delete(this.sources[0].parent as T.Group);
  this.active=this.open=this.shut=false;
  this.value=0;
 }
 update(age:number,clock:number,night=0,cue?:SiegeMistCue){
  if(this.dead)return;
  const state=jadeStage(age);
  if(!state.active){this.restore();return}
  if(!this.active){
   const key=this.sources[0].parent as T.Group;
   if(!key||owner.has(key))return;
   owner.set(key,this);
   for(const item of this.sources){
    this.previous.push(item.visible);item.visible=false;
   }
   this.court.visible=this.carved.visible=this.previous[0];
   this.lamps.visible=this.previous[1];
   this.active=true;
  }
  this.root.visible=true;
  this.value=state.density;this.open=state.clear;this.shut=age>=RETURN_END;
  const rear=cue?.view==='rear'&&this.shut;
  if(rear&&!this.ashes)this.ashes=ashResidue(this.root,this.field.terrain);
  if(this.ashes){
   this.ashes.mesh.visible=rear&&this.carved.visible;
   if(this.ashes.mesh.visible)this.ashes.update(Number.isFinite(night)?T.MathUtils.clamp(night,0,1):0);
  }
  // The response explicitly belongs to the already resealed story; don't
  // activate it during the formation's original quiet retreat.
  this.sea.update(clock,this.value,state.inward,night,this.shut?cue:undefined);
 }
 dispose(){
  if(this.dead)return;
  this.restore();this.dead=true;
  this.sea.dispose();this.ashes?.dispose();this.ashes=undefined;detach(this.court);detach(this.lamps);
  this.carved.geometry.dispose();this.root.removeFromParent();this.root.clear();
 }
}
