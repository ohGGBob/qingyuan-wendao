import * as T from 'three';
import {FRONT_COURTS} from './HuanglongRuinedKeep';

// Front-court ash is scenery only. Reuse the ground's integer-grid
// triangulation so no section of this brush can lift into the flight path.
export function ashResidue(parent:T.Group,terrain:(x:number,z:number)=>number){
 const pos:number[]=[],uv:number[]=[],tint:number[]=[],ix:number[]=[];
 for(const [i,{x,z,w,d}] of FRONT_COURTS.entries()){
  const a=Math.floor(x-w-1.7),b=Math.ceil(x+w+1.7);
  const c=Math.floor(z-d-1.7),e=Math.ceil(z+d+1.7),n=b-a+1;
  const width=Math.max(x-a,b-x),length=Math.max(z-c,e-z);
  const start=pos.length/3;
  for(let q=c;q<=e;q++)for(let p=a;p<=b;p++){
   const k=pos.length/3;
   pos.push(p,terrain(p,q)+.026,q);
   uv.push((p-x)/width,(q-z)/length);
   tint.push(i*.17);
   if(q>c&&p>a){
    const f=start+(q-c)*n+(p-a);
    if(k!==f)throw new Error('Unexpected ash grid');
    ix.push(f-n-1,f-1,f-n,f-n,f-1,f);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('stain',new T.Float32BufferAttribute(tint,1));
 g.setIndex(ix);
 g.computeBoundingSphere();
 const mat=new T.ShaderMaterial({
  name:'焦楼 · 柱脚余灰',transparent:true,depthWrite:false,depthTest:true,side:T.FrontSide,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  uniforms:{night:{value:0}},
  vertexShader:`
   attribute float stain;
   varying vec2 st;
   varying vec3 wp;
   varying float colour;
   void main(){
    st=uv;wp=(modelMatrix*vec4(position,1.)).xyz;colour=stain;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,
  fragmentShader:`
   uniform float night;
   varying vec2 st;
   varying vec3 wp;
   varying float colour;
   void main(){
    float a=sin(.7*wp.x+1.12*wp.z+colour*19.)+.58*sin(1.88*wp.x-1.66*wp.z);
    float debris=sin(wp.x*4.23+wp.z*2.21)*sin(wp.z*4.72-wp.x*2.03);
    float edge=1.-smoothstep(.58,.985,max(abs(st.x),abs(st.y))+.061*a);
    float shade=smoothstep(-.56,1.,a+.33*debris);
    float grain=smoothstep(-.17,.48,debris);
    float visibility=edge*mix(.14,.50,shade)*(.73+.25*grain);
    if(visibility<.008)discard;
    vec3 grey=mix(vec3(.034,.026,.031),vec3(.115,.095,.082),.16+.51*grain+.33*(1.-shade));
    gl_FragColor=vec4(grey*(1.-night*.47),visibility);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `,
 });
 const mesh=new T.Mesh(g,mat);
 mesh.name='前山 · 柱脚焦灰';mesh.visible=false;mesh.renderOrder=6;
 mesh.raycast=()=>{};
 parent.add(mesh);
 return {mesh,update(night:number){mat.uniforms.night.value=night;},
 dispose(){mesh.removeFromParent();g.dispose();mat.dispose();}};
}
