import * as T from 'three';
import type {Player} from '../types';
const v=()=>new T.Vector3();
interface Knot{p:T.Vector3;t:number;width:number}
export class TravelEffects{
  private readonly g=new T.BufferGeometry();
  private readonly trail:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
  private readonly knots:Knot[]=Array.from({length:34},()=>({p:v(),t:-200,width:0}));
  private count=0;private current=-1;private last=-99;
  private readonly ghosts:T.Group[]=[];
  private readonly tGhost=[-10,-10,-10];private ghostCursor=0;private waiting=0;private since=0;
  private readonly side=v();private readonly tangent=v();private readonly toEye=v();
  constructor(scene:T.Scene){
    const n=this.knots.length;this.g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*2*3),3).setUsage(T.DynamicDrawUsage));
    this.g.setAttribute('ink',new T.BufferAttribute(new Float32Array(n*2*2),2).setUsage(T.DynamicDrawUsage));
    const index:number[]=[];for(let i=0;i<n-1;i++){const a=2*i;index.push(a,a+1,a+2,a+1,a+3,a+2)}
    this.g.setIndex(index);this.g.setDrawRange(0,0);
    const mat=new T.ShaderMaterial({
      vertexShader:'attribute vec2 ink;varying vec2 field;void main(){field=ink;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 field;void main(){
        float u=abs(field.x),age=field.y;
        float dry=1.-smoothstep(.63,.966,u+.062*sin(age*156.+u*62.));
        float edge=.17*dry*(1.-smoothstep(.43,.99,age));
        float spine=exp(-u*u*16.)*(1.-smoothstep(.08,.95,age));
        vec3 c=mix(vec3(.018,.29,.26),vec3(.23,1.48,1.05),exp(-u*u*8.));
        c=mix(c,vec3(3.7,1.65,.37),exp(-u*u*150.)*(1.-age)*.42);
        gl_FragColor=vec4(c,clamp(edge+spine*.83,0.,1.));
      }`,
      transparent:true,depthWrite:false,side:T.DoubleSide
    });
    this.trail=new T.Mesh(this.g,mat);this.trail.frustumCulled=false;this.trail.renderOrder=7;scene.add(this.trail);
    const body=new T.CylinderGeometry(.147,.249,.58,7),limb=new T.CylinderGeometry(.054,.071,.44,6),head=new T.IcosahedronGeometry(.12,1);
    for(let i=0;i<3;i++){
      const ghost=new T.Group(),m=new T.MeshBasicMaterial({color:i%2?0xbaf6e8:0x81ded6,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
      const make=(g:T.BufferGeometry,x:number,y:number,z:number,rx=0,rz=0)=>{const part=new T.Mesh(g,m);part.position.set(x,y,z);part.rotation.set(rx,0,rz);ghost.add(part)};
      make(body,0,.99,-.04,.4);make(head,0,1.39,-.14);
      make(limb,-.18,.96,.014,-.63,-.51);make(limb,.19,1.03,-.18,.78,.49);
      make(limb,-.13,.46,.11,-.59,-.14);make(limb,.13,.48,-.13,.57,.14);
      ghost.visible=false;ghost.userData.mat=m;scene.add(ghost);this.ghosts.push(ghost);
    }
  }
  dodge(){this.waiting=3;this.since=.052;}
  reset(){this.count=0;this.current=-1;this.last=-99;this.waiting=0;this.g.setDrawRange(0,0);for(const a of this.ghosts)a.visible=false;this.tGhost.fill(-10);}
  step(h:number,time:number,p:Player,boost:boolean){
    if(p.mode==='fly'&&time-this.last>.026){
      this.last=time;this.current=(this.current+1)%this.knots.length;
      const q=this.knots[this.current];q.p.copy(p.position);q.p.y+=.19;
      q.p.x-=Math.sin(p.yaw)*.62;q.p.z+=Math.cos(p.yaw)*.62;
      q.t=time;q.width=boost?.47:.27;this.count=Math.min(this.count+1,this.knots.length);
    }
    this.since+=h;
    if(this.waiting&&this.since>.052){
      this.since=0;this.waiting--;
      const i=this.ghostCursor++%3,a=this.ghosts[i];a.position.copy(p.position);a.rotation.y=p.yaw;a.visible=true;this.tGhost[i]=time;
    }
    for(let i=0;i<3;i++){
      const a=this.ghosts[i],age=(time-this.tGhost[i])/.31;
      if(!a.visible)continue;
      if(age>=1)a.visible=false;else (a.userData.mat as T.MeshBasicMaterial).opacity=.18*(1-age)*(1-age);
    }
  }
  render(time:number,eye:T.Vector3){
    let length=this.count,n=this.knots.length;
    const id=(i:number)=>(this.current-i+n)%n;
    while(length>0&&time-this.knots[id(length-1)].t>.79)length--;
    this.count=length;
    if(length<2){this.g.setDrawRange(0,0);return;}
    const xyz=this.g.getAttribute('position'),attr=this.g.getAttribute('ink');
    for(let i=0;i<length;i++){
      const q=this.knots[id(i)],a=this.knots[id(Math.max(0,i-1))],b=this.knots[id(Math.min(length-1,i+1))];
      this.tangent.copy(a.p).sub(b.p).normalize();this.toEye.copy(eye).sub(q.p).normalize();this.side.crossVectors(this.tangent,this.toEye).normalize();
      const age=T.MathUtils.clamp((time-q.t)/.79,0,1),width=q.width*(.75+age*.36)*(i===0?.76:1);
      for(let l=0;l<2;l++){
        const offset=(l?1:-1)*width,j=2*i+l;
        xyz.setXYZ(j,q.p.x+this.side.x*offset,q.p.y+this.side.y*offset,q.p.z+this.side.z*offset);
        attr.setXY(j,l?1:-1,age);
      }
    }
    xyz.needsUpdate=attr.needsUpdate=true;this.g.setDrawRange(0,(length-1)*6);
  }
}
