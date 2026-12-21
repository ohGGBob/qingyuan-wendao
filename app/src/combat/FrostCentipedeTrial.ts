import {
  AdditiveBlending, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry, Vector3,
} from 'three';
import type {Player} from '../types';
import {FrostCentipedeSwarmCore} from './FrostCentipedeSwarmCore';
import {FrostCentipedeSwarmVisual} from './FrostCentipedeSwarmVisual';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const mistLight=()=>new MeshBasicMaterial({color:0x8fcae8,transparent:true,opacity:.44,blending:AdditiveBlending,depthWrite:false,side:2});
export class FrostCentipedeTrial {
  readonly root=new Group();
  readonly rules:FrostCentipedeSwarmCore;
  readonly swarm=new FrostCentipedeSwarmVisual();
  readonly stations:Mesh<RingGeometry,MeshBasicMaterial>[]=[];
  private readonly posts:Group[]=[];
  private readonly eye=V();
  private readonly focus=V();
  private index=0;
  private t=0;
  private shot=0;
  private moved=false;
  private readonly clay=new MeshStandardMaterial({color:0x435568,metalness:.18,roughness:.62});
  private readonly blue=new Color(0x88d6f8);
  private readonly amber=new Color(0xefcda6);
  private readonly lines:LineSegments<BufferGeometry,LineBasicMaterial>;

  constructor(scene:{add:(g:Group)=>unknown}, world:{ground:(x:number,z:number,guess:number)=>number},
    readonly origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,v:number)=>void){
    this.rules=new FrostCentipedeSwarmCore(origin.clone().add(V(0,0,-2.25)),4.45);
    scene.add(this.root);this.root.add(this.swarm.root);
    const pillar=new CylinderGeometry(.13,.23,1.75,6);
    const cap=new CylinderGeometry(.24,.13,.26,6);
    const ring=new RingGeometry(.52,.60,32);
    const segments:number[]=[];
    const corners=this.rules.cornerPositions;
    const localGround=corners.map(k=>world.ground(k.x,k.z,origin.y+3));
    for(let i=0;i<4;i++){
      const c=corners[i];
      const g = new Group();g.position.set(c.x,localGround[i],c.z);this.root.add(g);this.posts.push(g);
      const base=new Mesh(pillar,this.clay);base.position.y=.83;g.add(base);
      const head=new Mesh(cap,this.clay);head.position.y=1.69;g.add(head);
      const icon=new Mesh(ring,mistLight());icon.rotation.x=-Math.PI/2;icon.position.y=1.92;g.add(icon);this.stations.push(icon);
      const next=corners[(i+1)%4], y=c.y+2.85;
      for(let h=0;h<3;h++){
        segments.push(c.x,y-h*.21,c.z,next.x,y-h*.21,next.z);
        const u=.16+h*.30;
        segments.push(c.x,y,c.z,c.x,origin.y+.66,c.z);
        segments.push(c.x+(next.x-c.x)*u,y,c.z+(next.z-c.z)*u,c.x+(next.x-c.x)*u,origin.y+1.12,c.z+(next.z-c.z)*u);
      }
    }
    const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(segments,3));
    this.lines=new LineSegments(geometry,new LineBasicMaterial({color:0x90c6ec,transparent:true,opacity:.43,depthWrite:false,blending:AdditiveBlending}));
    this.root.add(this.lines);
    const originRing=new Mesh(new RingGeometry(1.14,1.19,44),mistLight());
    originRing.position.copy(this.rules.center).add(V(0,.055,0));originRing.rotation.x=-Math.PI/2;this.root.add(originRing);
  }

  get promptKey(){
    switch(this.rules.stage){
      case 'waiting':case 'complete':return 'F';
      case 'airborne':return 'K';
      case 'ward-check':return 'X';
      default:return null;
    }
  }
  get cue(){
    const c=this.rules;
    switch(c.stage){
      case 'waiting':return '光笼已经立好 · F 拍灵兽袋，放出十二条四翅霜蚣';
      case 'rising':return '看清背上的两对翼，这一段还未长齐六翼';
      case 'airborne':return '面向光笼中央 K 令霜蚣吐寒风';
      case 'breathing':return '寒风先遮住虫形，再卷往光笼各角 · 亮角 '+c.filled.filter(n=>n===3).length+'/4';
      case 'ward-check':return '各角寒雾都到了 · 回中圈 X 验查法阵';
      default:return '光笼已验。寒雾负责布置，不算杀伤或冻结 · F 可重开';
    }
  }
  operate(key:string,p:Player,yaw:number){
    const s=this.rules;
    if(key==='F'&&s.release(p.position)){
      this.index=0;this.moved=false;this.shot=this.t+1.52;this.sound('soar',.37);return true;
    }
    if(key==='K'){
      const off=this.focus.copy(s.center).sub(p.position);
      const aligned=off.lengthSq()<.55||off.normalize().dot(V(Math.sin(yaw),0,-Math.cos(yaw)))>.67;
      if(s.beginBreath(p.position,aligned)){
        this.moved=false;this.shot=this.t+2.01;this.sound('soar',.56);return true;
      }
      if(s.stage==='airborne')this.notify('站在笼中央附近，并朝向阵心，再遣霜蚣。');
    }
    if(key==='X'&&s.checkWard(p.position)){
      this.sound('kindle',.44);this.notify('各角的寒雾已得其位，阵眼无误。');return true;
    }
    return false;
  }
  tick(dt:number){
    this.t+=dt;this.rules.tick(dt);this.swarm.update(this.rules,this.t);
    for(let i=0;i<4;i++){
      const m=this.stations[i], n=this.rules.filled[i], count=n/3;
      m.material.color.copy(this.blue).lerp(this.amber,count);
      m.material.opacity=.42+.37*count+.12*Math.sin(this.t*3+i);
      m.scale.setScalar(1+count*.45);
    }
    this.lines.material.opacity=this.rules.stage==='complete'?.68:.36+.065*Math.sin(this.t*2.5);
    for(;this.index<this.rules.events.length;this.index++){
      const e=this.rules.events[this.index];
      if(e==='twelve-airborne')this.notify('十二条六翼霜蚣已经离袋，每条此时都是四翅。');
      if(e==='fog-at-four-training-corners'){
        this.notify('寒雾实地越过笼沿内侧，四个角标齐亮。回中圈验阵。');this.sound('kindle',.33);
      }
    }
  }
  view(aspect:number,p:Player,interrupt:boolean){
    if(interrupt)this.moved=true;
    if(this.moved||this.t>=this.shot)return null;
    const narrow=aspect<.85, airing=this.rules.stage==='rising'||this.rules.stage==='airborne';
    this.focus.copy(this.rules.center).lerp(p.position,airing?.23:.05);
    this.focus.y+=airing?1.87:1.3;
    this.eye.copy(this.focus).add(airing?V(narrow?-7.9:-6.9,narrow?2.95:2.1,3.7):V(narrow?-13.9:-11.6,narrow?10.1:7.2,9.3));
    return {eye:this.eye,focus:this.focus,fov:narrow?78:60,blend:Math.min(1,(this.shot-this.t)/.3),shot:airing?'frost-released':'frost-field'};
  }
}
