import * as T from 'three';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s,clamp}=T.MathUtils;
export const inBlue=v(2.34,47.42,-27.28);
export const inBlack=v(-2.72,47.42,-30.96);

// A strand follows the light, not a time-integrated particle emitter. Seeking
// a paused/reduced-motion frame gives the very same exit point and tail.
export class HuanglongComet {
 readonly root=new T.Group();
 private readonly line;
 private readonly heart;
 readonly stroke=new T.CubicBezierCurve3(v(1.18,39.4,-23.53),v(.75,40.15,-24.81),
  v(2.02,46.23,-27.69),inBlue.clone());
 constructor(parent:T.Group,private reduced:boolean,homeward=false){
  if(homeward){
   const c=this.stroke;
   [c.v0,c.v3]=[c.v3,c.v0];
   [c.v1,c.v2]=[c.v2,c.v1];
  }
  this.root.name=homeward?'青虹归阵':'青光出阵';
  const length=48,strands=13,pos=[],index=[];
  for(let i=0;i<strands;i++){
   const at=pos.length/3;
   for(let n=0;n<=length;n++)for(let j=0;j<2;j++){
    pos.push(n/length,j*2-1,i);
    if(n<length&&!j){
     const p=at+n*2;
     index.push(p,p+1,p+2,p+2,p+1,p+3);
    }
   }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(index);
  const uniforms={origin3:{value:this.stroke.v0},a:{value:this.stroke.v1},b:{value:this.stroke.v2},
   to:{value:this.stroke.v3},tip:{value:0},span:{value:0},time:{value:0},energy:{value:0}};
  this.line=new T.Mesh(geometry,new T.ShaderMaterial({
   uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,
   vertexShader:`
    uniform vec3 origin3,a,b,to;
    uniform float tip,span,time;
    varying vec3 uvw;
    vec3 path(float u){
     float v=1.-u;
     return origin3*v*v*v+3.*a*v*v*u+3.*b*v*u*u+to*u*u*u;
    }
    void main(){
     float u=position.x,k=position.z,edge=position.y;
     float f=clamp(tip-(1.-u)*span,0.,1.);
     float th=2.39996*k+time+6.5*u+.53*sin(k+10.*u+time);
     float width=mix(.029,.092,step(k,3.5));
     width=mix(width,.265,step(k,1.5));
     float r=(1.-step(k,1.5))*(.22+.16*sin(k*2.3)+.055*sin(4.*k+9.*u+time));
     vec3 p=path(f)+vec3(r*cos(th),.92-1.32*(1.-u),r*sin(th));
     vec4 eye=modelViewMatrix*vec4(p,1.);
     vec3 d=normalize(mat3(modelViewMatrix)*(path(min(1.,f+.003))-path(max(0.,f-.003))));
     vec2 right=normalize(vec2(d.y+.00001,-d.x));
     eye.xy+=right*edge*width*(.15+.85*u);
     uvw=position;
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`
    uniform float energy;
    varying vec3 uvw;
    void main(){
     float band=1.-smoothstep(.0,1.,abs(uvw.y));
     float ivory=pow(band,4.);
     vec3 jade=mix(vec3(.015,.40,.48),vec3(.11,.96,.83),band);
     vec3 c=mix(jade,vec3(.76,1.,.94),ivory);
     float weight=mix(.86,.42,smoothstep(2.,8.,uvw.z));
     gl_FragColor=vec4(c,energy*weight*band*smoothstep(.0,.46,uvw.x));
    }`
  }));
  this.line.name='出阵 · 青丝';
  this.line.frustumCulled=false;
  this.line.renderOrder=35;
  this.heart=new T.Mesh(new T.PlaneGeometry(3.9,4.6),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
   vertexShader:`
    varying vec2 q;
    void main(){
     vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
     p.xy+=position.xy;
     p.z+=.29;
     q=uv*2.-1.;
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec2 q;uniform float time,energy;
    void main(){
     float a=atan(q.y,q.x);
     float r=length(q);
     float edge=r+.018*cos(a*8.+time*2.)+.025*sin(a*11.-time*3.);
     float halo=exp(-5.*r);
     float pearl=1.-smoothstep(.02,.46,r);
     float spiral=exp(-63.*abs(edge-.36-.1*sin(a*3.+time*4.)));
     float sheen=(.15+.85*pearl);
     float weight=clamp(.55*pearl+halo+.66*spiral+.59*exp(-5.*abs(edge-.375)),0.,1.);
     vec3 c=mix(vec3(.04,.68,.67),vec3(.87,1.,.95),sheen);
     gl_FragColor=vec4(c,weight*(1.-smoothstep(.65,.99,r))*energy);
    }`
  }));
  this.heart.frustumCulled=false;
  this.heart.name='出阵 · 流光';
  this.heart.renderOrder=36;
  this.root.visible=false;
  this.root.add(this.line,this.heart);parent.add(this.root);
 }
 get trailing(){return this.root.visible&&this.line.visible}
 get charged(){return this.root.visible&&this.heart.visible}
 update(point:T.Vector3,t:number,clock:number){
  const f=clamp((t-.51)/1.92,0,1);
  const u=f*f*(3-2*f);
  this.stroke.getPoint(u,point);
  const time=this.reduced?.16:clock*.92;
  const energy=s(t,0,.42)*(.143+.857*s(t,.49,.94))*(1-s(t,2.06,2.74));
  this.root.visible=energy>.002;
  const tail=this.line.material.uniforms;
  tail.time.value=time;
  tail.energy.value=(this.reduced?.63:.9)*energy;
  tail.tip.value=u;
  tail.span.value=Math.min(.61,u)*(1-s(t,2.10,2.64));
  this.line.visible=tail.span.value>.003;
  this.heart.visible=energy>.002;
  this.heart.position.copy(point);this.heart.position.y+=.81;
  return u;
 }
}
