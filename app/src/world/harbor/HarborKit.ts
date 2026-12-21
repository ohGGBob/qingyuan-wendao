import * as T from 'three';
import type {Collider} from '../../types';
import {seedGenerator,texture,rot,up,type XYZ} from '../CanonAtelier';

export {rot,seedGenerator,texture,type XYZ};
export const {sin,cos,PI,abs,min,max,pow,sqrt}=Math;
export const V=T.Vector3;
export const SURFACE=-.72;
export const EMBANKMENT=.57;
export const WALL_Z=-10.5;
export const FAR_Z=85;
export const sunrise=new V(.8,.042,-.37).normalize();

type Color=number|T.Color;
type FloatRange={matrix:T.Matrix4;first:number;count:number};
type DrawGroup={floating:FloatRange[];geometry:T.BufferGeometry;material:T.Material;casts:boolean;name:string;matrices:T.Matrix4[];tints:T.Color[]};
// One deck lantern, nine storefront lights, a pair at the arch and three gates.
const lightSamples=18;
const scratch=new V(),scale=new V(),id=new T.Quaternion();

/** Tiles along the grain, using a different crop/shade per board. Canvas is
 * optional: headless story/path checks never require a browser or a WebGL device. */
function oldBoards(){
  const r=seedGenerator(51139);
  const tx=texture(768,112,c=>{
    c.fillStyle='#eadfcf';c.fillRect(0,0,768,112);
    for(let i=0;i<470;i++){
      const start=r(-130,770),length=r(13,440),y=r(0,112),f=r(.003,.019);
      c.beginPath();
      for(let x=0;x<=length;x+=8)c.lineTo(start+x,y+sin((x+start)*f)*r(.5,1.25)+sin((x+start)*.027)*1.7);
      c.strokeStyle=r()<.51?'rgba(57,42,30,.11)':'rgba(255,241,218,.32)';c.lineWidth=r(.26,1.6);c.stroke();
    }
    for(let i=0;i<5;i++){
      const x=r(0,768),y=r(0,112);
      for(let n=1;n<8;n++){
        c.beginPath();c.ellipse(x,y,n*4.2,n*.88,.035,0,PI*2);c.strokeStyle='rgba(45,27,19,.23)';c.stroke();
      }
    }
    for(let i=0;i<17;i++){
      const x=r()<.5?0:768,y=r(1,111);
      c.fillStyle='rgba(30,23,22,.32)';c.beginPath();c.moveTo(x,y);c.lineTo(x===0?r(5,160):768-r(5,160),y+r(-3,3));c.lineTo(x,y+r(.2,3.6));c.fill();
    }
    const rim=c.createLinearGradient(0,0,0,112);
    rim.addColorStop(0,'rgba(24,20,13,.7)');rim.addColorStop(.022,'rgba(252,236,202,.54)');
    rim.addColorStop(.051,'rgba(245,213,160,0)');rim.addColorStop(.933,'rgba(26,17,8,0)');rim.addColorStop(1,'rgba(27,18,10,.72)');
    c.fillStyle=rim;c.fillRect(0,0,768,112);
  });
  return tx;
}

/** A real twin-sided surface; no caps or hidden triangles. */
export function patch(nu:number,nv:number,fn:(u:number,v:number)=>XYZ){
  const pos:number[]=[],indices:number[]=[],uv:number[]=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    pos.push(...fn(i/nu,j/nv));uv.push(i/nu,1-j/nv);
    if(i&&j){
      const a=(nu+1)*(j-1)+i-1,b=a+nu+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

export class HarborKit {
  readonly root=new T.Group();
  readonly colliders:Collider[]=[];
  readonly time={value:0};
  readonly rand=seedGenerator(611331);
  readonly block=new T.BoxGeometry();
  readonly post=new T.CylinderGeometry(.97,1,1,9);
  readonly thread=new T.CylinderGeometry(.99,1,1,5,1,true);
  readonly rods=new T.CylinderGeometry(.94,1,1,6,1,true);
  readonly taper=new T.CylinderGeometry(.52,1,1,7);
  readonly paper=new T.SphereGeometry(1,14,9);
  readonly lamps:T.Vector4[]=Array.from({length:lightSamples},()=>new T.Vector4(0,0,0,0));
  private used=0;
  /** Static low-cost irradiance samples; no additional shadow maps or draw loops. */
  glow(x:number,y:number,z:number,power:number){
    if(this.used<this.lamps.length)this.lamps[this.used++].set(x,y,z,power);
  }
  readonly flat=this.mat();
  readonly cloth=this.mat(null,true);
  readonly plank=this.mat(oldBoards());
  readonly fire=new T.MeshBasicMaterial();
  readonly silk=new T.MeshBasicMaterial({map:texture(256,160,c=>{
    const rnd=seedGenerator(118),g=c.createLinearGradient(0,0,0,160);
    for(const [u,color] of [[0,'#5f1310'],[.21,'#c5220b'],[.28,'#f84c18'],[.49,'#ffbb72'],[.61,'#ff9053'],[.72,'#f5491a'],[.94,'#8d2214'],[1,'#591116']] as const)g.addColorStop(u,color);
    c.fillStyle=g;c.fillRect(0,0,256,160);
    for(let j=0;j<12;j++){
      c.fillStyle='rgba(115,13,2,.42)';c.fillRect(j*256/12,0,1.57,160);
    }
    for(let j=0;j<33;j++){
      c.fillStyle='rgba(108,23,8,.24)';c.fillRect(0,j*160/33,256,1.2);
    }
    for(let j=0;j<16;j++){
      c.fillStyle='rgba(118,30,2,.21)';c.fillRect(0,rnd(34,119),256,.49);
    }
    for(const y of [36,121]){
      c.fillStyle='#b14715';c.fillRect(0,y,256,4);c.fillStyle='#fca751';c.fillRect(0,y+1.4,256,1.9);
    }
  })});
  readonly lattice=new T.MeshBasicMaterial({map:texture(180,128,c=>{
    const r=seedGenerator(7683),g=c.createRadialGradient(77,84,5,100,59,125);
    g.addColorStop(0,'#fffcd1');g.addColorStop(.51,'#fcc891');g.addColorStop(1,'#8d552a');
    c.fillStyle=g;c.fillRect(0,0,180,128);
    for(let j=0;j<2419;j++){
      c.fillStyle='rgba(141,83,69,.165)';c.fillRect(r(0,180),r(0,128),r(.25,1.19),r(.43,1.43));
    }
  })});
  readonly stone=this.mat(texture(240,112,c=>{
    const r=seedGenerator(4713);
    c.fillStyle='#dddaca';c.fillRect(0,0,240,112);
    for(let j=0;j<360;j++){
      c.beginPath();c.fillStyle=j%2?'rgba(40,51,55,.04)':'rgba(255,243,230,.087)';
      c.ellipse(r(0,240),r(0,112),r(1,18),r(1,8),r(-.4,.4),0,Math.PI*2);c.fill();
    }
    for(let j=0;j<3100;j++){
      c.fillStyle=j%3?'rgba(95,85,64,.17)':'rgba(255,255,243,.73)';c.fillRect(r(0,240),r(0,112),r(.65,2.09),r(.68,1.79));
    }
    for(let j=0;j<3;j++){
      c.strokeStyle=['#78746b','#b3aca2','#efe7d9'][j];c.lineWidth=1;c.strokeRect(j+.5,j+.5,239-j*2,111-j*2);
    }
  }));
  readonly animations:((clock:number)=>void)[]=[];
  private readonly commands=new Map<string,DrawGroup>();
  private moving?:T.Matrix4;
  /** Keep the boarding planks and collision surface stationary. A tiny rocking
   * motion goes into just the contiguous subrange occupied by each boat, so
   * spars, gunwales and cabin are still instanced across the entire scene. */
  moored(x:number,z:number,hero:boolean,build:()=>void){
    const matrix=new T.Matrix4(),pivot=new T.Matrix4().makeTranslation(-x,0,-z);
    const origin=new T.Matrix4(),rotation=new T.Matrix4();
    this.moving=matrix;
    try{build()}finally{this.moving=undefined}
    this.animations.push(time=>{
      const phase=time*.936+x*.201+z*.75;
      const y=sin(phase*1.31)*(hero?.009:.063);
      origin.makeTranslation(x,y,z);
      rotation.makeRotationX(sin(phase)*(hero?.006:.04));
      matrix.multiplyMatrices(origin,rotation).multiply(pivot);
    });
  }
  constructor(readonly origin:T.Vector3){
    this.root.name='嘉元城 · 运河侧埠';this.root.position.copy(origin);
  }
  /** Local light transport: instead of black silhouettes use the colour of the
   * canal air behind each roof. Independent of the host scene fog and of origin. */
  mat(map:T.Texture|null=null,double=false){
    const m=new T.MeshLambertMaterial({map,side:double?T.DoubleSide:T.FrontSide,fog:false});
    m.onBeforeCompile=shader=>{
      shader.vertexShader=`uniform vec4 quayLamps[${lightSamples}]; uniform vec3 quayBase; varying float vNearLantern; varying vec4 canalEye;\n`+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 canalWorld=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        canalWorld=instanceMatrix*canalWorld;
        #endif
        canalWorld=modelMatrix*canalWorld;
        canalEye=vec4(canalWorld.xyz-cameraPosition,canalWorld.y);
        vNearLantern=0.;
        vec3 local=canalWorld.xyz-quayBase;
        if(dot(local,local)<1521.) {
          for(int n=0;n<${lightSamples};n++){
            vec3 v=local-quayLamps[n].xyz;
            vNearLantern+=quayLamps[n].w/(.44+dot(v,v)*1.62);
          }
        }
      `);
      shader.uniforms.canalOrigin={value:this.origin.y};
      shader.uniforms.quayBase={value:this.origin};shader.uniforms.quayLamps={value:this.lamps};
      shader.fragmentShader='varying float vNearLantern; varying vec4 canalEye; uniform float canalOrigin;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float dist=length(canalEye.xyz);
        float elev=canalEye.w-canalOrigin;
        float mist=1.-exp(-max(0.,dist-5.)*(.0074+.0048*exp(-max(0.,elev)*.18)));
        float warm=pow(max(0.,dot(normalize(canalEye.xyz),vec3(.907,.048,-.419))),5.);
        vec3 air=mix(vec3(.145,.238,.352),vec3(.558,.348,.303),warm)*(.78+.22*smoothstep(45.,195.,dist));
        outgoingLight+=vec3(1.,.43,.175)*(diffuseColor.rgb+.012)*min(1.34,vNearLantern);
        outgoingLight=mix(outgoingLight*vec3(.817,.97,1.015)+vec3(.008,.0128,.018),air,mist*.91);
        #include <opaque_fragment>
      `);
    };
    return m;
  }
  at(name:string,g:T.BufferGeometry,m:T.Material,c:Color,x:number,y:number,z:number,w=1,h=1,d=1,q=id,casts=true){
    const key=[g.id,m.id,+casts].join('|');
    let b=this.commands.get(key);
    if(!b)this.commands.set(key,b={geometry:g,material:m,casts,name,matrices:[],tints:[],floating:[]});
    if(this.moving){
      let range=b.floating.at(-1);
      if(!range||range.matrix!==this.moving){
        range={matrix:this.moving,first:b.matrices.length,count:0};b.floating.push(range);
      }
      range.count++;
    }
    b.matrices.push(new T.Matrix4().compose(scratch.set(x,y,z),q,scale.set(w,h,d)));
    b.tints.push(typeof c==='number'?new T.Color(c):c);
  }
  box(c:Color,x:number,y:number,z:number,w:number,h:number,d:number,q=id,m:T.Material=this.flat,cast=true){
    this.at('木、石筑件',this.block,m,c,x,y,z,w,h,d,q,cast);
  }
  beam(a:XYZ,b:XYZ,r:number,c:Color,taper=false,cast=true){
    const d=scratch.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();
    if(len<.0001)return;
    const q=new T.Quaternion().setFromUnitVectors(up,d.multiplyScalar(1/len));
    this.at('桅、缆与枝条',taper?this.taper:r<.035?this.thread:!cast||r<.081?this.rods:this.post,this.flat,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,q,cast);
  }
  snag(a:XYZ,b:XYZ,drop:number,radius=.014,col=0x927551){
    let prev=a;
    for(let i=1;i<=11;i++){
      const t=i/11,next:XYZ=[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t-4*t*(1-t)*drop,a[2]*(1-t)+b[2]*t];
      this.beam(prev,next,radius,col,false,false);prev=next;
    }
  }
  solid(x:number,bottom:number,z:number,w:number,h:number,d:number,climbable=false){
    const box=new T.Box3(new V(x-w/2,bottom,z-d/2),new V(x+w/2,bottom+h,z+d/2)).translate(this.origin);
    this.colliders.push({box,climbable});
  }
  flush(){
    for(const b of this.commands.values()){
      const mesh=new T.InstancedMesh(b.geometry,b.material,b.matrices.length);
      mesh.name=b.name;mesh.castShadow=b.casts;mesh.receiveShadow=!(b.material instanceof T.MeshBasicMaterial);
      b.matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,b.tints[i]);});
      mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;this.root.add(mesh);
      if(b.floating.length){
        const attr=mesh.instanceMatrix,tmp=new T.Matrix4();
        attr.setUsage(T.DynamicDrawUsage);
        mesh.boundingSphere!.radius+=.19;
        const start=b.floating[0].first,end=b.floating.at(-1)!;
        const range=(end.first+end.count-start)*16;
        this.animations.push(()=>{
          for(const item of b.floating)for(let i=item.first;i<item.first+item.count;i++)
            mesh.setMatrixAt(i,tmp.multiplyMatrices(item.matrix,b.matrices[i]));
          attr.clearUpdateRanges();attr.addUpdateRange(start*16,range);attr.needsUpdate=true;
        });
      }
    }
    this.commands.clear();
  }
}
