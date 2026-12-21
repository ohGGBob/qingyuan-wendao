import * as T from 'three'
import type {Collider} from '../types'

const PI=Math.PI, tau=2*PI
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type Tint=number|T.Color
const finish=/* glsl */`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`
// One metric, depth-tested floor. The tall windows' lattices are woven into
// indirect light, the two animated candles into the near-field reflection.
const floorV=/* glsl */`
 varying vec3 room;
 void main(){room=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const floorF=/* glsl */`
 uniform float clock;
 uniform vec2 foot;
 varying vec3 room;
 float hash(vec2 p){
   vec3 a=fract(p.xyx*.1041);a+=dot(a,a.yzx+31.32);
   return fract((a.x+a.y)*a.z);
 }
 float mask(float d,float w){
   float a=clamp(.6*fwidth(d),.00086,.046);
   return 1.-smoothstep(w-a,w+a,abs(d));
 }
 float windowBar(float x,float w){return mask(fract(x)-.5,w);}
 float shade(vec2 p){return 1./(1.+dot(p,p));}
 void main(){
   vec2 p=room.xz;
   float x=abs(p.x),z=p.y;
   vec2 st=vec2(p.x/.891+.5,z/1.34+.21);
   st.y+=.5*mod(floor(st.x),2.);
   float slab=hash(floor(st));
   vec2 joint=abs(fract(st)-.5);
   float speckle=hash(floor(p*vec2(114.,143.)));
   float grain=sin(17.*p.x+5.*p.y+sin(4.*z)+sin(p.x*17.))*.005;
   float seams=max(mask(.5-joint.x,.005),mask(.5-joint.y,.004));
   float s=clamp(.777+.223*slab+grain+.045*speckle-.36*seams,0.,1.);
   vec3 base=mix(vec3(.042,.044,.047),vec3(.115,.129,.134),slab)*s;
   // Woven central runner, fine gold fret and discrete plum diamond pattern.
   float q=abs(fract(.934*z+.5)-.5);
   float field=min(1.,mask(x-.678,.007)+mask(x-.889,.013)+mask(x-.723,.003));
   field+=mask(abs(q-.25)*.386+abs(x-.8)-.073,.006);
   vec2 weave=abs(fract(p*vec2(2.6,2.21)+.5)-.5);
   float petal=mask(weave.x+weave.y-.368,.022)+.38*mask(length(weave)-.12,.017);
   float yarn=.79+.18*hash(floor(p*vec2(230.,86.)))+.14*petal;
   vec3 silk=mix(vec3(.115,.021,.021),vec3(.053,.009,.012),step(.69,x))*yarn;
   silk=mix(silk,vec3(.375,.194,.062)*yarn,min(1.,field)*.86);
   base=mix(base,silk,1.-smoothstep(.916,.925,x));
   float slant=z+.48*p.x;
   float grid=(1.-.71*windowBar(slant/.408,.064))*(1.-.77*windowBar((p.x-.18)/.533,.074));
   float bay=1.-smoothstep(.211,.323,abs(fract(slant/3.65)-.5));
   float sun=bay*smoothstep(-2.59,.95,p.x)*(1.-smoothstep(3.69,4.54,p.x))*grid;
   base+=vec3(.275,.243,.182)*sun+vec3(.035,.055,.068)*bay*grid;
   float flicker=.95+.044*sin(clock*9.7)+.032*sin(clock*15.7);
   vec3 ember=vec3(.573,.187,.038);
   base+=flicker*ember*(shade(vec2(x-1.96,z+1.039)*vec2(1.75,1.21))
       +.35*shade(vec2(x-1.88,z+.74)*vec2(9.,.74))
       +.45*shade(vec2(p.x+1.65,z-1.16)*vec2(1.36,1.7)));
   base+=.091*vec3(.21,.42,.62)*shade(vec2(p.x*.55,z-.67));
   float ao=(.77+.23*smoothstep(-5.3,-4.36,z))*(1.-.66*smoothstep(3.61,4.82,x));
   base*=ao*(1.-.84*shade(vec2(x-.708,z+3.685)*vec2(3.08,5.6)));
   base*=1.-.702*shade(vec2(x-2.096,z+1.045)*vec2(3.57,3.97));
   base*=1.-.712*shade(vec2(x-2.865,z-4.189)*vec2(4.01,4.2));
   vec2 gap=p-foot;
   base*=1.-.825*shade(gap*vec2(3.47,5.98));
   base*=1.-.454*shade((gap+vec2(-.24,.237))*vec2(3.12,1.95));
   gl_FragColor=vec4(base,1.);
   ${finish}
 }
`
const paperV=/* glsl */`
 varying vec2 p;
 void main(){
   p=vec2(position.z,position.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`
const paperF=/* glsl */`
 varying vec2 p;
 void main(){
   float u=p.x,y=p.y;
   float n=.5+.5*sin(471.*u+214.*y+sin(137.*u));
   float d=1.9+.34*sin(u*2.43)+.17*cos(u*4.18)+.07*sin(u*7.31);
   float a=smoothstep(d-.12,d+.26,y);
   float b=smoothstep(d-.8,d-.29,y);
   vec3 paper=mix(vec3(.144,.191,.184),vec3(.439,.682,.697),b);
   paper=mix(paper,vec3(.90,.985,.858),a);
   paper*=.67+.05*n+.139*abs(cos(2.4*u));
   gl_FragColor=vec4(paper,1.);
   ${finish}
 }
`
const wickV=/* glsl */`
 varying float flare;
 uniform float clock;
 void main(){
   vec3 p=position;
   float start=instanceMatrix[3].x*6.4+instanceMatrix[3].z;
   float glow=sin(clock*8.1+start)+.51*sin(clock*17.3-2.51*start);
   float t=p.y*.5+.5;
   p.xz*=1.09-.41*t;
   p.x+=t*t*(.16+.29*glow);
   p.y+=.19*glow*t;
   flare=glow*.16+.17*t;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
 }
`
const wickF=/* glsl */`
 varying float flare;
 void main(){
   gl_FragColor=vec4(vec3(4.08,1.387,.215)*(1.+flare),1.);
   ${finish}
 }
`
const smokeV=/* glsl */`
 uniform float clock;
 varying vec2 st;
 void main(){
   st=uv;
   vec3 p=position;
   float t=uv.y;
   p.x+=.11*t*sin(t*6.71-clock*.97)+.061*t*t*sin(t*11.7-clock*1.5);
   p.z+=.093*t*cos(7.1*t-clock);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }
`
const smokeF=/* glsl */`
 varying vec2 st;
 uniform float clock;
 void main(){
   float t=st.y;
   float x=(st.x-.5)/(.03+.19*t);
   float wisps=.55+.38*sin(17.*t-clock*2.16)+.07*sin(33.*t-clock*5.01);
   float density=exp(-x*x)*(.29+.13*wisps)*(1.-smoothstep(.01,1.,t));
   gl_FragColor=vec4(.922,.706,.481,density);
   ${finish}
 }
`
interface Stack{m:T.Matrix4[];t:T.Color[]}
const stack=():Stack=>({m:[],t:[]})

/**
 * Original room for the optional gift excerpt. Local +Z leads back to the
 * door. The table, book and fittings are scenic interpretation, not level
 * items. The underlying plateau is flat, carries the feet and stays intact.
 */
export class RetreatGiftRoom{
 readonly root=new T.Group()
 readonly boxes:Collider[]=[]
 private readonly clock={value:0}
 private readonly foot={value:new T.Vector2(0,4.06)}
 private readonly light=new T.PointLight(0xffbb74,7.3,6.6,1.68)
 private readonly bookLamp=new T.PointLight(0xffc283,3.35,5.2,1.7)
 private readonly wisp=new T.PointLight(0x9ed5ff,9.5,8.9,1.64)
 private readonly materials=new Set<T.Material>()
 private readonly meshes=new Set<T.BufferGeometry>()
 private readonly batched:T.InstancedMesh[]=[]
 constructor(readonly origin:T.Vector3){
   this.root.position.copy(origin)
   this.root.name='归门 · 祠内烛影'
   const cubes=stack(),rounds=stack(),facets=stack(),wicks=stack(),lamps=stack()
   const timber=0x743e2b,brown=0x482928,dark=0x321f23,verm=0x8c3020,amber=0xc68f50
   const gold=0xf2c172,seal=0x3d635b,wall=0x626059,pine=0x293f43
   const post=0x712821,char=0x261c20,linen=0xf0d8ab,clay=0xb54329
   const up=v(0,1,0),q=new T.Quaternion()
   const block=(a:Stack,c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,rotation=new T.Quaternion())=>{
     a.m.push(new T.Matrix4().compose(v(x,y,z),rotation,v(w,h,d)))
     a.t.push(new T.Color(c))
   }
   const box=(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0)=>{
     block(cubes,c,x,y,z,w,h,d,q.setFromAxisAngle(up,yaw))
   }
   const cylinder=(c:Tint,x:number,y:number,z:number,r:number,h:number)=>block(rounds,c,x,y,z,r,h,r)
   const carved=(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number)=>block(facets,c,x,y,z,w,h,d)
   const beam=(c:Tint,a:T.Vector3,b:T.Vector3,w:number,d=w)=>{
     const dir=b.clone().sub(a),p=a.clone().lerp(b,.5),h=dir.length()
     block(cubes,c,p.x,p.y,p.z,w,h,d,q.setFromUnitVectors(up,dir.normalize()))
   }
   const wallBlock=(x:number,z:number,w:number,d:number,y0=-.01,y1=5.3)=>{
     this.boxes.push({box:new T.Box3(this.at(x-w/2,y0,z-d/2),this.at(x+w/2,y1,z+d/2)),climbable:false})
   }
   const batch=(a:Stack,geometry:T.BufferGeometry,material:T.Material,name:string,solid=true)=>{
     this.materials.add(material);this.meshes.add(geometry)
     const mesh=new T.InstancedMesh(geometry,material,a.m.length)
     mesh.name=name
     a.m.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,a.t[i])})
     this.batched.push(mesh)
     mesh.castShadow=mesh.receiveShadow=solid
     this.root.add(mesh)
   }
   const patch=(geometry:T.BufferGeometry,material:T.Material,name:string)=>{
     this.materials.add(material);this.meshes.add(geometry)
     const mesh=new T.Mesh(geometry,material);mesh.name=name;this.root.add(mesh)
     return mesh
   }
   const uniforms={clock:this.clock,foot:this.foot}
   patch(new T.PlaneGeometry(10.1,17.13).rotateX(-PI/2).translate(0,.004,1.66),
     new T.ShaderMaterial({vertexShader:floorV,fragmentShader:floorF,uniforms}),'石砖 · 织毡')
   // Deep wall returns stop the camera even when running right against them.
   for(const side of [-1,1]){
     wallBlock(side*4.96,1.67,.58,16.8)
     box(dark,side*4.99,2.57,1.66,.18,5.26,16.8)
     box(brown,side*4.77,.48,1.66,.21,.97,16.7)
     for(const y of [.21,.94,3.32,4.02]){
       box(timber,side*4.68,y,1.66,.29,.14,16.74)
       box(amber,side*4.53,y+.044,1.66,.017,.015,16.74)
     }
     patch(new T.PlaneGeometry(16.56,2.55).rotateY(-side*PI/2).translate(side*4.826,2.136,1.66),
       new T.ShaderMaterial({vertexShader:paperV,fragmentShader:paperF}),'窗后 · 浅山')
     for(let i=0;i<=5;i++){
       const z=-6.5+i*3.256,x=side*4.42
       cylinder(post,x,2.47,z,.235,5.09)
       for(const [y,r,h,col] of [[.115,.35,.22,0x586268],[.287,.308,.119,0xa89973],[.391,.257,.128,dark],[.47,.247,.039,amber],[3.57,.247,.06,amber],[3.67,.29,.103,dark]]){
         cylinder(col,x,y,z,r,h)
       }
       for(let k=0;k<4;k++)box(k%2?pine:verm,x,3.76+.132*k,z,.56+.326*k,.126,.63+.37*k)
       beam(timber,v(x,3.02,z),v(x-side*1.12,4.08,z),.154)
       if(side===1)box(brown,0,4.34,z,9.46,.314,.286)
       if(i===5)continue
       for(let k=0;k<3;k++){
         const m=z+.544+1.084*k
         for(let j=-2;j<=2;j++)box(brown,side*4.72,2.15,m+j*.215,.063,2.22,j===0?.05:.036)
         for(const y of [1.192,1.48,2.773,3.065])box(brown,side*4.68,y,m,.07,.046,1.097)
         for(const j of [-1,1])beam(timber,v(side*4.641,2.75,m),v(side*4.641,2.112,m+.449*j),.053)
         for(const j of [-1,1])beam(timber,v(side*4.641,1.496,m),v(side*4.641,2.112,m+.449*j),.053)
       }
     }
   }
   wallBlock(0,-6.53,10,.48);wallBlock(0,9.84,10,.51)
   wallBlock(0,1.64,10,16.9,4.17,5.49)
   box(char,0,4.94,1.69,10,.38,16.93)
   for(let i=-11;i<=11;i++)box(timber,.416*i,4.68,1.66,.115,.14,16.7)
   for(const z of [-6.596,9.81]){
     box(wall,0,2.56,z,9.79,5.27,.28)
     for(const y of [.13,.32,1.03,3.68,4.07])box(brown,0,y,z+(z>0?-.16:.16),9.67,.186,.186)
   }
   for(let i=-16;i<=16;i++)box(i%2?timber:brown,i*.266,2.06,9.59,.256,4.223,.197)
   for(const side of [-1,1]){
     const x=side*.253
     cylinder(amber,x,1.44,9.413,.042,.2)
     carved(amber,x,1.526,9.444,.072,.071,.07)
     for(const y of [.86,1.97,3.09])for(let j=0;j<6;j++)carved(amber,x+side*j*.31,y,9.461,.035,.035,.045)
   }
   // A lacquered ancestral wall, behind three ranks of unstamped tablets.
   // The bronze inlay is abstract relief, not a transcription of any names.
   box(post,0,2.35,-6.31,6.01,4.21,.21)
   box(pine,0,2.42,-6.183,5.56,3.91,.12)
   for(let i=0;i<56;i++)box(i%2?0x724033:0x4c2d29,(i-27.5)*.094,2.28,-6.101,.082,3.78,.045)
   for(const side of [-1,1]){
     const x=side*2.83
     cylinder(post,x,2.14,-5.68,.22,4.28)
     for(const y of [.133,.313,3.35,3.49,3.82])cylinder(amber,x,y,-5.68,.239,.043)
     box(brown,3.66*side,2.37,-6.127,.82,3.39,.138)
     box(0x9c573e,3.66*side,2.39,-6.04,.741,3.2,.063)
     for(const s of [-1,1])box(amber,(3.66+s*.322)*side,2.4,-5.988,.02,3.12,.036)
     for(let i=0;i<8;i++){
       const y=1.08+.36*i
       for(const m of [-1,1]){
         beam(amber,v(3.66*side,y-.114,-5.982),v(3.66*side+m*.114,y,-5.982),.021)
         beam(amber,v(3.66*side,y+.114,-5.982),v(3.66*side+m*.114,y,-5.982),.021)
       }
     }
   }
   for(const [r,c,depth] of [[.864,0x321c18,.081],[.852,0xd49a55,.036],[.782,0xd49a55,.013],[.53,0xe5b47c,.014]]){
     const shape=new T.TorusGeometry(r,depth,7,68).translate(0,3.12,-6)
     patch(shape,new T.MeshStandardMaterial({color:c,roughness:.62}),'铜嵌团花')
   }
   for(let i=0;i<8;i++){
     const a=i*PI/4
     const rim=(angle:number,k:number)=>v(Math.sin(angle)*k,3.12+Math.cos(angle)*k,-5.965)
     for(const d of [-1,1]){
       beam(amber,rim(a,.12),rim(a+d*.317,.337),.044)
       beam(amber,rim(a,.714),rim(a+d*.317,.337),.036)
       beam(amber,rim(a,.724),rim(a+d*.112,.626),.026)
     }
     carved(gold,.718*Math.sin(a),3.12+.718*Math.cos(a),-5.916,.048,.048,.026)
   }
   carved(amber,0,3.12,-5.94,.148,.148,.051)
   const table=(x:number,z:number,w:number,h:number,d:number)=>{
     box(timber,x,h-.054,z,w,.107,d)
     box(amber,x,h-.096,z,w+.032,.02,d+.031)
     box(brown,x,h-.17,z,w-.061,.132,d-.052)
     box(verm,x,h-.256,z,w-.167,.062,d-.114)
     for(const a of [-1,1])for(const b of [-1,1]){
       const u=x+a*(w/2-.102),s=z+b*(d/2-.111)
       box(brown,u,(h-.17)*.5,s,.104,h-.154,.108)
       box(amber,u,.142,s,.117,.021,.121)
       box(timber,u,.062,s,.141,.119,.147)
       beam(timber,v(u,h-.429,s),v(u-a*.19,h-.221,s),.052)
     }
   }
   const candle=(x:number,y:number,z:number,h:number)=>{
     cylinder(brown,x,y+.031,z,.158,.062)
     cylinder(amber,x,y+.072,z,.125,.021)
     cylinder(timber,x,y+h*.222,z,.041,h*.426)
     cylinder(amber,x,y+h*.386,z,.123,.047)
     cylinder(verm,x,y+h*.664,z,.052,h*.564)
     for(const k of [.463,.509])cylinder(gold,x,y+h*k,z,.053,.009)
     cylinder(clay,x,y+h*.925,z,.054,.032)
     cylinder(char,x,y+h*.942,z,.008,.073)
     block(wicks,0xffffff,x,y+h+.033,z,.034,.081,.034)
   }
   const whiteGlaze=0xc4c8a2
   table(0,-5.41,5.11,.92,1.34)
   // Keep the entire dais out of the playable strip. Ending these adjacent
   // volumes at tabletop height let a jump-dash drop between their rear
   // faces and the wall. Joining them vertically to the roof closes the gap.
   wallBlock(0,-5.52,5.04,1.57,0,4.18)
   for(let tier=0;tier<3;tier++){
     const h=.92+tier*.323,z=-5.16-tier*.359
     if(tier){
       box(timber,0,h-.177,z,3.63,.351,.36)
       box(amber,0,h-.037,z,3.699,.027,.396)
     }
     const n=5-tier
     for(let j=-n;j<=n;j++){
       const x=j*.31
       const top=.444+.093*tier+.051*Math.cos(j)
       box(dark,x,h+.023,z,.276,.067,.172)
       box(amber,x,h+.055,z,.249,.022,.166)
       box(0x291d1a,x,h+.045+top*.5,z,.177,top,.080)
       carved(0x33221a,x,h+.051+top,z,.092,.071,.043)
       for(const s of [-1,1])box(amber,x+.063*s,h+top*.5+.053,z+.042,.009,top-.036,.006)
       box(amber,x,h+top+.026,z+.041,.128,.012,.009)
       box(amber,x,h+.08,z+.041,.128,.012,.009)
       box(0xb98b52,x,h+.046+top*.533,z+.043,.021,top*.626,.013)
     }
   }
   for(const s of [-1,1]){
     candle(s*2.18,.923,-5.18,.927)
     candle(s*1.854,.923,-5.67,.648)
     for(let i=0;i<3;i++){
       const x=s*(.481+.321*i)
       cylinder(whiteGlaze,x,.957,-4.901,.132,.045)
       for(const a of [-1,1])carved(i%2?0xb86b2a:0x9b3521,x+a*.053,1.028,-4.887,.069,.062,.064)
       carved(0xc69238,x,1.098,-4.9,.071,.069,.061)
     }
     // Joined candle rails and the pair of lanterns near the entrance.
     for(const z of [-1.045,4.189]){
       const x=s*(z<0?2.096:2.865)
       cylinder(pine,x,.086,z,.243,.172)
       cylinder(amber,x,.183,z,.19,.038)
       cylinder(timber,x,.539,z,.093,.692)
       cylinder(amber,x,.807,z,.116,.097)
       cylinder(seal,x,.896,z,.221,.084)
       candle(x,.94,z,.714)
       wallBlock(x,z,.424,.431,0,1.778)
     }
     for(const z of [-4.9,-.17,5.365]){
       const x=s*3.253
       cylinder(brown,x,3.706,z,.014,1.48)
       block(lamps,new T.Color(1.82,.555,.119),x,2.748,z,.244,.34,.244)
       for(const h of [2.427,3.069]){
         cylinder(dark,x,h,z,.204,.089)
         cylinder(gold,x,h+.037,z,.206,.021)
       }
       for(let k=0;k<8;k++){
         const a=k*PI/4
         for(const b of [-1,1]){
           const ring=(r:number,y:number)=>v(x+r*Math.sin(a),y,z+r*Math.cos(a))
           beam(brown,ring(.163,2.748+b*.32),ring(.247,2.748),.012)
         }
       }
       cylinder(verm,x,2.256,z,.034,.272)
     }
   }
   // A lidded censer and incense filament.
   cylinder(dark,0,.963,-4.881,.161,.073)
   carved(amber,0,1.089,-4.881,.239,.141,.198)
   cylinder(0x796745,0,1.172,-4.881,.225,.079)
   cylinder(gold,0,1.196,-4.881,.228,.018)
   for(const i of [-1,0,1])beam(0x913521,v(i*.038,1.19,-4.886),v(i*.067,1.536,-4.886),.009)
   patch(new T.PlaneGeometry(.47,1.64,2,38).translate(0,2.34,-4.886),new T.ShaderMaterial({
     vertexShader:smokeV,fragmentShader:smokeF,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
   }),'沉烟')
   // Folded cloth cover, ivory leaves and short stitches. Abstract marks,
   // never a purported literal page, name, genealogy or inventory object.
   const bookX=-1.82,bookZ=1.145
   table(bookX,bookZ,1.835,.952,.812)
   wallBlock(bookX,bookZ,1.78,.782,0,1.019)
   candle(bookX-.602,.952,bookZ-.058,.558)
   box(seal,bookX+.217,.977,bookZ,.843,.049,.535)
   for(const s of [-1,1]){
     const x=bookX+.212+s*.184
     box(linen,x,1.024,bookZ,.351,.046,.481)
     for(let k=0;k<6;k++){
       const a=x+(k-2.5)*.045
       box(brown,a,1.048,bookZ-.071,.005,.002,.146+.077*Math.cos(k+s))
       box(brown,a,1.048,bookZ+.106,.005,.002,.067+.043*Math.cos(k-s))
     }
   }
   box(verm,bookX+.224,1.049,bookZ+.109,.018,.004,.388)
   // Tall shadowed return walls. The walkable strip is unblocked.
   wallBlock(0,-3.819,2.2,.603,0,4.18)
   wallBlock(0,-4.32,4.321,.874,0,4.18)
   batch(cubes,new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.837}),'木作 · 格心')
   batch(rounds,new T.CylinderGeometry(1,1,1,14),new T.MeshStandardMaterial({roughness:.688}),'漆柱 · 烛台')
   batch(facets,new T.SphereGeometry(1,11,9),new T.MeshStandardMaterial({roughness:.714}),'供果 · 鎏金')
   batch(lamps,new T.SphereGeometry(1,16,9),new T.MeshBasicMaterial(),'绢灯',false)
   batch(wicks,new T.SphereGeometry(1,9,7),new T.ShaderMaterial({uniforms,vertexShader:wickV,fragmentShader:wickF}),'烛芯',false)
   this.light.position.set(-.21,2.237,-3.941)
   this.bookLamp.position.set(-1.95,1.785,1.149)
   this.wisp.position.set(2.933,2.98,-1.8)
   this.root.add(this.light,this.bookLamp,this.wisp)
 }
 at(x:number,y:number,z:number){return v(x,y,z).add(this.origin)}
 update(time:number,player:T.Vector3){
   this.foot.value.set(player.x-this.origin.x,player.z-this.origin.z)
   this.clock.value=time
   this.light.intensity=6.86+.179*Math.sin(8.851*time)+.113*Math.sin(18.43*time)
   this.bookLamp.intensity=3.12+.197*Math.sin(10.47*time-.3)
 }
 dispose(){
   this.root.removeFromParent()
   for(const mesh of this.batched)mesh.dispose()
   this.materials.forEach(m=>m.dispose());this.meshes.forEach(g=>g.dispose())
   this.root.clear()
 }
}
