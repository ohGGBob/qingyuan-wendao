import * as T from 'three';
import {v,type Glyphs} from './HuanglongPursuitArt';

const {sin,cos,PI}=Math;
const TWO=2*PI;
const {lerp,smootherstep:s}=T.MathUtils;

/** Silk and sealed net share the same ribbons. Every near thread stops at
 * the lotus rim until Han directs the binding sweep. No homing projectile
 * and no second damage volume are created. */
export class BellThreads{
 private readonly mesh;
 private readonly nodes;
 private readonly strips;
 private readonly segments;
 private readonly center=v();
 private readonly last=v();
 private readonly span=v();
 private readonly front=v();
 private readonly lateral=v();
 private readonly hot=v();
 constructor(parent:T.Group,compact:boolean){
  const count=this.strips=compact?18:26,n=this.segments=compact?18:26;
  const pos=this.nodes=new T.BufferAttribute(new Float32Array(count*2*(n+1)*3),3).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[],colors=[];
  for(let i=0;i<count;i++)for(let j=0;j<=n;j++)for(let side=0;side<2;side++){
   const c=new T.Color(i%2?0xfe6747:0x41f1e3);
   uv.push(j/n,side);colors.push(c.r,c.g,c.b);
   const k=(n+1)*2*i+2*j+side;
   if(j&&side)indices.push(k-3,k-1,k,k-3,k,k-2);
  }
  const g=new T.BufferGeometry().setIndex(indices).setAttribute('position',pos)
    .setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    .setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const material=new T.ShaderMaterial({
   uniforms:{life:{value:0},clock:{value:0},sever:{value:0}},
   side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,vertexColors:true,
   vertexShader:`varying vec2 st;varying vec3 rgb;
    void main(){st=uv;rgb=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;varying vec3 rgb;uniform float life,clock,sever;
    void main(){
     float u=st.x,v=abs(st.y*2.-1.);
     float core=1.-smoothstep(.02,.30,v);
     float fringe=1.-smoothstep(.42,1.,v);
     float wave=.65+.35*cos(u*17.-clock*6.);
     float cut=smoothstep(-1.+sever*1.92,-.87+sever*1.92,cos(41.*u));
     gl_FragColor=vec4(rgb+.56*core*wave,life*(.16*fringe+.7*core+.22*wave*fringe)*cut*smoothstep(.0,.18,u));
     #include <colorspace_fragment>
    }`
  });
  this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=5;
  this.mesh.name='双阵纹 · 青红光丝';parent.add(this.mesh);this.hide();
 }
 hide(){this.mesh.visible=false}
 draw(fx:Glyphs,camera:T.Camera,w:T.Vector3,t:number,birth:number,rush:number,coil:number,sever:number){
  if(birth<.001||sever>.994){this.hide();return 0}
  const n=this.segments,count=this.strips,life=birth*(1-sever);
  let contacts=0;
  this.mesh.visible=true;
  const uniforms=this.mesh.material.uniforms;
  uniforms.life.value=life;uniforms.clock.value=t;uniforms.sever.value=sever;
  for(let i=0;i<count;i++){
   const phase=i*2.718,sign=i%2?1:-1;
   const base=i*TWO/count+.13*sin(phase+t*.52);
   const outer=4.66+.58*cos(i)+2.07*(1-coil);
   const rFront=1.57+.1*sin(phase)+2.45*(1-rush);
   for(let j=0;j<=n;j++){
    const u=j/n,flow=u*birth;
    const angle0=base+(.33*sin(5*flow-i)+.63*flow)*sign;
    const angle1=base+sign*(flow*5.16+.23*sin(t));
    const a=lerp(angle0,angle1,coil)+sever*sign*1.18*(1-flow);
    const r=lerp(lerp(outer,rFront,flow),1.53+.49*sin(flow*PI)+.056*cos(phase),coil)+sever*(1.36+.6*cos(phase));
    const y0=.87+.52*sin(phase)+.63*(1-flow)*sin(flow*4+phase+t*.75);
    const y1=-.18+2.78*(sign>0?flow:1-flow)+.24*sin(phase+flow*2);
    const y=lerp(y0,y1,coil)+sever*(.34*sin(flow*36)+.52*sin(phase));
    const p=this.center.set(w.x+r*sin(a),w.y+y,w.z+r*cos(a));
    // A camera-facing ribbon can retain a thin bright core on a phone.
    const side=this.lateral;
    if(j){
     this.span.subVectors(p,this.last);this.front.subVectors(camera.position,p);
     side.crossVectors(this.front,this.span).normalize();
    }else side.set(0,1,0);
    side.multiplyScalar((.037+.015*cos(phase))*life*(.86+.48*coil));
    const k=i*(n+1)*2+j*2;
    this.nodes.setXYZ(k,p.x+side.x,p.y+side.y,p.z+side.z);
    this.nodes.setXYZ(k+1,p.x-side.x,p.y-side.y,p.z-side.z);
    this.last.copy(p);
   }
   if(Math.hypot(this.last.x-w.x,this.last.z-w.z)<1.69&&rush>.986&&birth>.99)contacts++;
   this.hot.copy(this.last);
   fx.point(this.hot,.051*life,i%2?0xff966e:0x9effee,1.7,t+phase);
   if(sever>.02)fx.point(this.hot,.126*life,i%2?0xff6842:0x42f9cc,1,phase,'glow');
  }
  this.nodes.needsUpdate=true;return contacts;
 }
}
