import {AdditiveBlending,Group,Mesh,MeshBasicMaterial,RingGeometry,Vector3,type WebGLRenderer} from 'three';
import type {Player} from '../types';
import {WanlongWatchCore} from './WanlongWatchCore';
import {WanlongMirrorVisual} from './WanlongMirrorVisual';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Ground={ground(x:number,z:number,y:number):number};
const band=(c:number,o:number)=>new MeshBasicMaterial({color:c,opacity:o,transparent:true,depthWrite:false,side:2,blending:AdditiveBlending});

export class WanlongWatchTrial {
 readonly root=new Group();
 readonly rules:WanlongWatchCore;
 readonly vision:WanlongMirrorVisual;
 readonly markers:Mesh<RingGeometry,MeshBasicMaterial>[]=[];
 private readonly eye=V();
 private readonly focus=V();
 private time=0;
 private viewUntil=0;
 constructor(scene:{add:(g:Group)=>unknown},ground:Ground,readonly desk:Vector3,
   private readonly renderer:WebGLRenderer,private notify:(t:string)=>void,private sound:(t:string,n:number)=>void){
   this.rules=new WanlongWatchCore(desk);
   this.rules.sites.forEach(site=>{
    const y=ground.ground(site.x,site.z,desk.y+3.10);
    if(Number.isFinite(y))site.y=y;
   });
   this.vision=new WanlongMirrorVisual(desk,this.rules.sites);
   this.root.add(this.vision.root);scene.add(this.root);
   for(const p of [desk,...this.rules.sites]){
    const n=new Mesh(new RingGeometry(1.14,1.19,43),band(0xa2bdc5,.60));
    n.position.copy(p).add(V(0,.053,0));n.rotation.x=-Math.PI/2;
    this.markers.push(n);this.root.add(n);
   }
 }
 get promptKey(){
  const c=this.rules;
  if(c.state==='idle'||c.state==='placing'||c.state==='verified')return 'F';
  if(c.enabled&&c.visibleInChannel===c.selected&&c.pulse)return 'X';
  return 'K';
 }
 get cue(){
  const c=this.rules;
  if(c.state==='idle')return '万珑珠远察试台 · F 整备两颗珠，不是神识扩张';
  if(c.state==='placing')return '亲自走到两侧珠座 F 安放 · '+c.stationed.filter(Boolean).length+'/2';
  if(!c.enabled)return '回银幕边 K 开阵。停阵时幕上不会继续显示新变化';
  if(c.state==='verified')return '已亲眼看到了这一刻的异动 · K 撤阵，或 F 重试';
  if(c.visibleInChannel===c.selected&&c.pulse)return '当前银幕确看见异动 · X 标记，K 可撤阵';
  return '银幕在看第 '+(c.selected+1)+' 颗珠 · Q 切另一个视野，等实际画面出现';
 }
 operate(key:string,p:Player){
  const c=this.rules;
  if(key==='F'&&c.prepare(p.position)){this.sound('kindle',.32);return true;}
  if(key==='F'&&c.place(p.position)){this.sound('land',.37);return true;}
  if(key==='K'&&c.switchPower(p.position)){
   this.viewUntil=c.enabled?this.time+10.20:this.time+3.6;this.sound('kindle',.43);
   if(!c.enabled)this.notify('关闭阵心后，银幕已阻断，不会继续远察。');return true;
  }
  if(key==='Q'&&c.swapFeed(p.position)){this.viewUntil=this.time+10.20;this.sound('soar',.32);return true;}
  if(key==='X'&&c.confirm(p.position)){
   this.viewUntil=this.time+3.1;
   this.notify('银幕上目前确实可见异动。不是透墙读心，也没有替你攻击或瞬移。');this.sound('kindle',.54);return true;
  }
  return false;
 }
 tick(dt:number){
  this.time+=dt;this.rules.tick(dt);this.vision.update(this.rules,this.time,this.renderer);
  this.markers.forEach((m,i)=>{
    m.material.color.setHex(i===0?0x9ab8d4:this.rules.stationed[i-1]?0xc8dccb:0xb8a493);
    m.material.opacity=.46+.18*Math.sin(this.time*4.2+i);
  });
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt)this.viewUntil=0;
  const t=this.viewUntil-this.time;if(t<=0)return null;
  const n=aspect<.84;this.focus.copy(this.desk).add(V(0,1.02,-1.43));
  this.eye.copy(this.focus).add(V(n?-.99:-1.45,n?1.28:.92,n?4.24:3.31));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,t/.36),fov:n?69:58,shot:'wanlong-mirror-desk'};
 }
}
