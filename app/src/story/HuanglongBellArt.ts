import * as T from 'three';
import {Inlay,v} from './HuanglongPursuitArt';

const {sin,cos,PI}=Math,TAU=PI*2;
const rim=(r:number,y:number,a:number)=>v(r*sin(a),y,r*cos(a));
const hoop=(r:number,w:number,y:number)=>new T.TorusGeometry(r,w,6,32).rotateX(.5*PI).translate(0,y,0);
const icicle=0xb8dbec,gold=0xffce7a,shadow=0x2e5364;

export function banner(){
 const b=new Inlay();
 b.stroke(v(0,-.16),v(0,.62),.012,0x6c4235,.79);
 b.oval(v(0,.62),v(.019,.037,.019),gold);
 for(const y of [-.14,.13,.5,.57])b.add(new T.CylinderGeometry(.021,.021,.024,7).translate(0,y,0),gold);
 // A swallowtail on a creased silk panel. Keep the hand on the wooden staff.
 const plane=new T.PlaneGeometry(1,1,13,8),p=plane.attributes.position,uv=plane.attributes.uv;
 const at=(x:number,y:number)=>v(.389*x-.008,.21+.31*y+.025*sin(x*5)-.071*x*x,
   .051*sin(x*5.65-.74*y)+.014*sin(x*11));
 for(let i=0;i<p.count;i++){
  const y=uv.getY(i),x=uv.getX(i)*(1-.39*(1-Math.abs(y*2-1)));
  const a=at(x,y);p.setXYZ(i,a.x,a.y,a.z);
 }
 plane.computeVertexNormals();b.add(plane,0x118169,.5);
 for(const side of [0,1])b.ridge(Array.from({length:8},(_,i)=>at(i/7,side)),.007,gold);
 for(const line of [-1,1]){
  const bead=(a:number)=>at(.34+.18*cos(a),.52+.224*sin(a)).add(v(0,0,line*.009));
  b.ridge(Array.from({length:17},(_,i)=>bead(i*TAU/16)),.007,0xffe7a5);
  b.ridge([at(.175,.49),at(.345,.74),at(.53,.47),at(.344,.26),at(.175,.49)],.004,0xd2ffdc);
 }
 return b.mesh('绿阵旗 · 燕尾');
}

export function arrayDisc(){
 const b=new Inlay();
 b.add(new T.CylinderGeometry(.16,.172,.036,24),0x5f584d);
 b.add(hoop(.17,.009,0),gold);
 for(const y of [-.026,.026]){
  b.add(hoop(.112,.005,y),0xe6c37a);
  for(const sign of [-1,1]){
   b.add(new T.CircleGeometry(.095,18,sign<0?0:PI,PI).rotateX(-PI/2).translate(0,y,0),
    sign<0?0xff6955:0x26cbb0);
   b.oval(v(0,y,sign*.052),v(.017,.006,.017),0xfbe8af);
  }
  for(let i=0;i<12;i++){
   const a=i*TAU/12;
   b.stroke(rim(.123,y,a),rim(.158,y,a),.008,i%2?0xffdab1:0xe8ffff);
  }
 }
 return b.mesh('阵盘 · 青红分流');
}

export function silverChime(){
 const b=new Inlay();
 const profile=[[0,.501],[.22,.50],[.305,.449],[.37,.332],[.381,.08],[.45,-.19],
  [.529,-.324],[.54,-.379],[.495,-.393],[.427,-.237],[.356,.02],[.321,.348],[.192,.422],[0,.417]];
 b.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40),0xd0e2f0,.68);
 b.add(new T.TorusGeometry(.119,.029,8,23).translate(0,.581,0),icicle,.58);
 b.add(new T.TorusGeometry(.13,.023,7,24).rotateY(PI/2).translate(0,.563,0),0x7c9ba8);
 b.stroke(v(0,.40),v(0,-.33),.024,shadow);b.oval(v(0,-.33),v(.071,.086,.071),0xa7cddd);
 for(const [r,y,w,c]of [[.542,-.361,.019,0xc3ebfd],[.502,-.282,.014,shadow],
  [.455,-.206,.014,icicle],[.39,.08,.013,shadow],[.385,.253,.011,0xe7c284],[.363,.351,.016,icicle],
  [.317,.44,.013,shadow]])b.add(hoop(r,w,y),c);
 // Bronze tracery and ridges make the metal readable at both scales.
 for(let i=0;i<12;i++){
  const a=i*TAU/12,u=a+PI/12;
  b.stroke(rim(.454,-.182,a),rim(.393,.055,u),.013,shadow);
  b.stroke(rim(.393,.055,u),rim(.454,-.182,a+PI/6),.013,shadow);
  b.oval(rim(.398,.16,a),v(.041,.041,.041),icicle);
  b.oval(rim(.438,-.09,u),v(.029,.029,.029),0xe2b373);
 }
 const m=b.mesh('银钟 · 双环云纹');
 const p=m.geometry.attributes.position;
 const dest=new Float32Array(p.count*3);
 // Deform a single stable bell into uneven silver runnels. The silhouette
 // changes before it disappears; the unmolten crown survives longest.
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z);
  const sag=(.49+.34*sin(a*5)+.14*cos(a*13))*(.8-y)*.74;
  dest[3*i]=x*(.44+.28*sin(4*a))-.064*y;
  dest[3*i+1]=-.32+.19*y-sag;
  dest[3*i+2]=z*(.68+.22*cos(5*a));
 }
 m.geometry.morphAttributes.position=[new T.BufferAttribute(dest,3)];
 m.updateMorphTargets();m.frustumCulled=false;return m;
}

export function greenGlobe(){
 const globe=new T.Mesh(new T.SphereGeometry(1,36,24),new T.ShaderMaterial({
  uniforms:{clock:{value:0},strength:{value:0},heat:{value:0}},
  transparent:true,depthWrite:false,
  vertexShader:`varying vec3 n,view,local;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);view=-p.xyz;n=normalMatrix*normal;local=position;
    gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec3 n,view,local;uniform float clock,strength,heat;
   void main(){
    float grazing=1.-abs(dot(normalize(n),normalize(view)));
    float a=atan(local.x,local.z),y=local.y;
    float t=clock*1.45;
    float f=.46*sin(11.*a+sin(7.*y-t)+cos(13.*y-2.*t))+.29*cos(21.*a-2.*y+sin(4.*y-2.*t));
    float heatline=smoothstep(.11,.95,f-.76*y+.71*heat)*(1.-smoothstep(.28,.99,y));
    float fres=pow(grazing,1.82);
    vec3 col=mix(vec3(.018,.31,.28),vec3(.18,1.,.73),heatline);
    col+=fres*vec3(.51,1.,.67);
    gl_FragColor=vec4(col,strength*(.055+.58*fres+.25*heatline));
    #include <colorspace_fragment>
   }`
 }));
 globe.renderOrder=6;globe.name='青灯火 · 罩钟';return globe;
}
