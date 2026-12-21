import * as T from 'three';
import {openSeal,firstRush,finalRush,SealFlow} from './HuanglongSealFlow';
import {HuanglongSealCanopy,canopyImpact} from './HuanglongSealCanopy';

const {smootherstep:s}=T.MathUtils;
type V=T.Vector3;

function grid(rows:[number,number,number][]){
 const verts:number[]=[],faces:number[]=[];
 let k=0;
 for(const [count,w,h] of rows)for(let j=0;j<count;j++,k++){
  const base=verts.length/3;
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
   verts.push(x/w,y/h,k);
   if(y&&x){
    const p=base+y*(w+1)+x;
    faces.push(p-w-2,p-w-1,p,p-w-2,p,p-1);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);
 return g;
}

// Eight pieces of silk. They descend together and part at their seams.
// Keep the front nearly transparent at head level, with the same three
// broken / unbroken strokes used on the instrument itself.
function silk(compact:boolean){
 const material=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,
  uniforms:{clock:{value:0},spread:{value:0},tear:{value:0},reply:{value:0},recoil:{value:0}},
  vertexShader:`
   varying vec3 st;
   uniform float clock,spread,tear,reply,recoil;
   void main(){
    st=position;
    float u=position.x,v=position.y,j=position.z;
    float a=(j+u)*.78539816;
    float x=cos(a),z=sin(a);
    float r=(.75+.25*spread)*(1.+.076*sin(v*3.14)+.034*sin(v*6.28+clock*2.+a*4.));
    float focus=smoothstep(.36,.92,x*reply)*max(z,0.);
    r*=1.-.29*focus*recoil;
    float slip=tear*(.93+.41*sin(j*4.2));
    r+=.28*slip;
    float crest=55.2+1.11*max(0.,z)-.58*x*x;
    vec3 p=vec3(5.+5.43*r*x,mix(48.02,crest,v),-30.+3.40*r*z);
    p.y+=(1.-spread)*(3.35+5.*(1.-v))+.19*sin(3.*a+clock);
    p.xz+=vec2(-z,x)*slip*(1.5*u-.76);
    p.y+=slip*(2.*v-1.)*(1.5+sin(j));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 st;
   uniform float clock,spread,tear;
   float edge(float d,float w){
    float aa=clamp(fwidth(d),.0001,.022);
    return 1.-smoothstep(w,w+aa,abs(d));
   }
   void main(){
    float u=st.x,v=st.y,j=st.z;
    // Let irregular burns race through the weave on release.
    float slit=abs(u-.5+.16*sin(v*8.+j)+.026*sin(v*51.-j*4.));
    float weave=.035*cos(u*80.+v*66.+j)+.028*cos(v*126.);
    float loss=slit+.11+weave+.10*sin(u*15.+2.*v+j);
    float intact=smoothstep(-.01,.04,loss-tear*.86)*(1.-smoothstep(.74,1.,tear));
    float hot=smoothstep(.01,.05,tear)*(1.-smoothstep(.015,.075,loss-tear*.86));
    float border=min(u,1.-u),rim=min(v,1.-v);
    float wire=max(edge(border,.002),max(edge(rim,.003),.61*edge(rim-.023,.001)));
    float soft=.48*exp(-17.*border)+.66*exp(-31.*rim);
    float pulse=.5+.5*sin(14.*v-clock*2.4+j);
    float y=(v-.13)*30.;
    float n=floor(y+1.5);
    float cut=mod(floor(j/exp2(clamp(n,0.,2.))),2.);
    float ink=edge(y+1.-n,.225)*edge(u-.5,.267)*step(0.,n)*step(n,2.);
    ink*=mix(1.,smoothstep(.042,.066,abs(u-.5)),cut);
    float fog=.045+.045*pulse+.32*soft;
    float lum=clamp(.55*wire+.91*ink+.56*soft,0.,1.);
    vec3 c=mix(vec3(.037,.23,.32),vec3(.52,.88,1.1),lum);
    c=mix(c,vec3(1.3,1.17,.81),max(ink,wire*wire));
    c=mix(c,vec3(1.43,.48,.075),hot);
    float alpha=min(.97,fog+wire*.56+ink+.70*hot);
    gl_FragColor=vec4(c,alpha*intact*smoothstep(.0,.22,spread));
   }`
 });
 const shell=new T.Mesh(grid([[8,compact?6:8,compact?6:9]]),material);
 shell.name='太玄八卦图 · 阵壁';shell.frustumCulled=false;shell.renderOrder=5;
 return shell;
}

// Two smaller braids wrap a tapering fire path. Only the attached
// glints and a few burnt scraps face the camera, not the field itself.
function spark(compact:boolean,jet:T.CubicBezierCurve3){
 const material=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,
  uniforms:{mouth:{value:jet.v0},lip:{value:jet.v1},bow:{value:jet.v2},knot:{value:jet.v3},
   span:{value:0},tip:{value:new T.Vector3()},guard:{value:new T.Vector3()},
   impact:{value:new T.Vector3()},clock:{value:0},show:{value:0},gain:{value:0},recoil:{value:0},
   force:{value:0},rip:{value:0}},
  vertexShader:`
   uniform vec3 mouth,lip,bow,knot,tip,guard,impact;uniform float span;
   uniform float clock,gain,recoil,show,force,rip;
   varying vec4 st;
   void main(){
    float u=position.x,v=position.y,k=position.z;
    vec2 d=position.xy*2.-1.;
    float alpha=1.;
    vec4 vtx;
    if(k<2.5){
     // Curl the flame back only after it has cleared the teeth.
     // The tangent follows the bend instead of the tip-to-mouth chord.
     float f=u*span;
     float w=sin(3.1415926*u)*smoothstep(.0,.36,span);
     float angle=6.2831853*(2.2*u+.5*k)-clock*7.;
     vec3 low=mix(mouth,lip,f),bend=mix(lip,bow,f),high=mix(bow,knot,f);
     vec3 entry=mix(low,bend,f),exitPoint=mix(bend,high,f);
     vec3 p=mix(entry,exitPoint,f);
     if(k>.5)p+=w*.23*vec3(cos(angle),sin(angle),sin(angle+1.5));
     vtx=modelViewMatrix*vec4(p,1.);
     vec2 gaze=(modelViewMatrix*vec4(exitPoint-entry,0.)).xy;
     vec2 normal=vec2(-gaze.y,gaze.x)/max(length(gaze),.001);
     vtx.xy+=normal*d.y*(k<.5?.32:.107)*(.27+.73*sin(2.64*u))*(1.+force*.46);
     alpha=gain;
    }else if(k<6.5){
     vec3 p=k<3.5?guard:k<4.5?tip:k<5.5?impact:vec3(5.,56.31,-26.72);
     vtx=modelViewMatrix*vec4(p,1.);
     float scale=k<3.5?.93:k<4.5?.62+.35*force:k<5.5?1.46-1.03*recoil:.27+3.64*rip;
     alpha=k<3.5?show:k<4.5?gain:k<5.5?recoil:smoothstep(.0,.06,rip)*(1.-smoothstep(.19,.7,rip));
     vtx.xy+=d*scale;
    }else{
     float a=k*2.39996;
     float phase=fract(k*.382);
     float glide=rip*(.66+.55*phase);
     vec3 p=vec3(5.+5.29*cos(a)*(1.+.34*glide),48.5+7.36*phase,-30.+3.44*sin(a)*(1.+.64*glide));
     p.y+=glide*(4.1*sin(k*5.1)-1.)-1.65*glide*glide;
     vtx=modelViewMatrix*vec4(p,1.);
     float b=a+glide*4.;
     vec2 thin=d*vec2(.047+.046*phase,.105+.159*phase);
     vtx.xy+=mat2(cos(b),sin(b),-sin(b),cos(b))*thin;
     alpha=smoothstep(.0,.17,rip)*(1.-smoothstep(.58,1.,rip));
    }
    st=vec4(d,k,alpha);gl_Position=projectionMatrix*vtx;
   }`,
  fragmentShader:`
   varying vec4 st;uniform float clock;
   float edge(float d,float w){
    return 1.-smoothstep(w,w+clamp(fwidth(d),.006,.14),abs(d));
   }
   void main(){
    vec2 d=st.xy;
    float k=st.z,gain=st.w,r=length(d),a=atan(d.y,d.x);
    vec3 gold=vec3(1.21,.74,.15),white=vec3(1.2,1.13,.82);
    vec3 c;
    float alpha;
    if(k<2.5){
     float core=exp(-7.1*abs(d.y));
     c=mix(vec3(1.3,.118,.014),white,core);
     alpha=(1.-smoothstep(.11,.98,abs(d.y)))*(.92+.08*sin(d.x*24.-clock*8.));
    }else if(k<3.5){
     // The ward is a curved pair of white-jade wings with a dark edge.
     float mask=.5+.5*cos(2.*a);
     float line=edge(r-.54,.034)*smoothstep(.23,.83,mask);
     float crescent=edge(d.y+.21-.57*d.x*d.x,.049)*(1.-smoothstep(.55,.95,abs(d.x)));
     float core=exp(-6.*r);
     c=mix(vec3(.04,.31,.46),vec3(.73,1.15,1.31),max(line,crescent)+core);
     alpha=min(.97,1.64*core+line+crescent+.54*(1.-smoothstep(.04,.91,r)));
    }else if(k<4.5){
     float star=exp(-5.*r)+.4*exp(-25.*abs(d.x*d.y))*(1.-r);
     c=mix(vec3(1.21,.17,.013),white,min(1.,star*1.5));
     alpha=(1.-smoothstep(.11,1.,r))*(.82+star);
    }else if(k<6.5){
     float blast=edge(r-.73,.039)+.35*edge(r-.61,.012)+.67*exp(-5.*r);
     alpha=blast+pow(abs(cos(5.*a)),8.)*(1.-smoothstep(.0,.80,r));
     c=k<5.5?vec3(.66,1.2,1.34):gold;
    }else{
     c=mix(vec3(.135,.32,.37),gold,smoothstep(.21,.86,d.y));
     alpha=1.-smoothstep(.75,1.,max(abs(d.x),abs(d.y)));
    }
    gl_FragColor=vec4(c,clamp(gain*alpha,0.,1.));
   }`
 });
 const mesh=new T.Mesh(grid([[3,compact?30:46,1],[4+(compact?22:46),1,1]]),material);
 mesh.name='火灵元力 · 破阵';mesh.frustumCulled=false;mesh.renderOrder=6;
 return mesh;
}

export class HuanglongSeal {
 readonly flow=new SealFlow();
 readonly canopy:HuanglongSealCanopy;
 private readonly jet=new T.CubicBezierCurve3();
 private readonly wall;
 private readonly fire;
 constructor(root:T.Group,private reduced:boolean,compact:boolean){
  this.wall=silk(compact);this.fire=spark(compact,this.jet);
  this.wall.visible=this.fire.visible=false;
  root.add(this.wall,this.fire);
  this.canopy=new HuanglongSealCanopy(root,reduced);
 }
 hide(){
  this.wall.visible=this.fire.visible=false;
  this.canopy.hide();this.flow.reset();
 }
 get closed(){return this.wall.visible&&this.flow.closed&&this.wall.material.uniforms.spread.value===1}
 get burst(){return this.fire.visible&&this.flow.broken&&this.flow.tip.distanceToSquared(this.flow.front)<.01}
 get clear(){return this.flow.cleared&&!this.fire.visible&&!this.wall.visible}
 update(t:number,axis:number,mouth:V,fromScroll:boolean){
  const flow=this.flow;
  flow.update(t,axis,mouth);
  this.wall.visible=this.fire.visible=t>=openSeal&&!flow.cleared;
  this.canopy.update(t,mouth,fromScroll,s(flow.sinceBurst,0,1),flow.recoil);
  if(!this.wall.visible)return;
  const clock=t*(this.reduced?.2:1),a=this.wall.material.uniforms,b=this.fire.material.uniforms;
  const spread=s(t,canopyImpact+.075,firstRush),rip=s(flow.sinceBurst,0,1);
  a.clock.value=b.clock.value=clock;
  a.spread.value=spread;a.tear.value=b.rip.value=rip;
  a.reply.value=flow.struckSide;a.recoil.value=b.recoil.value=flow.recoil;
  // SealFlow bends X and Z only, so Y gives the progress of the
  // outgoing or recoiling stroke. Trace a growing arc; weld it to
  // the physical tip before the earliest guard contact (> .88).
  const rim=flow.recoil>0?flow.flash:flow.front,dy=rim.y-mouth.y;
  const course=dy>.01?T.MathUtils.clamp((flow.tip.y-mouth.y)/dy,0,1):1;
  const weld=s(course,.45,.84),jet=this.jet;
  jet.v0.copy(mouth);
  jet.v1.set(mouth.x-2.36,mouth.y+.01,mouth.z+.48);
  jet.v3.copy(rim).lerp(flow.tip,weld);
  jet.v2.set(mouth.x-1.19,jet.v3.y+1.11,mouth.z+.20);
  b.span.value=course+(1-course)*weld;
  jet.getPoint(b.span.value,b.tip.value);
  b.guard.value.copy(flow.guard);
  b.impact.value.copy(flow.flash);
  b.force.value=s(t,finalRush-.05,flow.burstAt);
  b.show.value=spread*(1-s(t,finalRush,finalRush+.16));
  b.gain.value=flow.pulse;
 }
 dispose(){
  this.canopy.dispose();
  for(const mesh of [this.wall,this.fire]){
   mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
  }
 }
}

