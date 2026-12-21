import * as T from 'three';

export const netShadeGather=1.84;
export const netShadeBreath=1.99;

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
const yaw=-.44;

/** A small ink silhouette, not a new actor or a new spell. It lives in
 * the existing net. The same posed mouth anchors the defence ribbons. */
export class HuanglongNetShade {
 readonly root=new T.Group();
 private readonly head=new T.Group();
 private readonly neck=new T.Group();
 private readonly mouth=new T.Object3D();
 private readonly opening:T.Mesh;
 private readonly meshGeo=new Set<T.BufferGeometry>();
 private readonly eyes:T.MeshBasicMaterial;
 private readonly lip:T.MeshBasicMaterial;
 private readonly ink=new T.ShaderMaterial({
  name:'墨影 · 冷玉与近网反光',
  uniforms:{exhale:{value:0}},
  vertexShader:/* glsl */`
   varying vec3 n;
   varying vec3 eye;
   varying vec3 local;
   void main(){
    local=position;
    n=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:/* glsl */`
   varying vec3 n;
   varying vec3 eye;
   varying vec3 local;
   uniform float exhale;
   void main(){
    vec3 N=normalize(n),V=normalize(eye);
    float rim=pow(1.-max(0.,dot(N,V)),2.0);
    float blue=max(0.,dot(N,normalize(vec3(-.58,.31,.73))));
    float gold=max(0.,dot(N,normalize(vec3(.74,.44,.47))));
    float gloss=pow(blue,15.);
    float stria=.5+.5*sin(22.*local.x+31.*local.y+7.*local.z);
    vec3 c=vec3(.005,.004,.010)+vec3(.014,.014,.023)*blue*(.82+.18*stria);
    c+=vec3(.13,.15,.21)*rim+vec3(.058,.083,.13)*gloss;
    c+=vec3(.16,.073,.026)*(pow(gold,7.)+gold*rim)*(.63+.26*exhale);
    gl_FragColor=vec4(c,1.);
   }`
 });
 constructor(parent:T.Group,low:boolean,private readonly reduced:boolean) {
  this.root.name='网心 · 聚拢的墨影';
  this.root.add(this.neck);
  this.neck.add(this.head);
  this.root.rotation.y=yaw;
  this.head.position.set(0,.143,.045);
  this.eyes=new T.MeshBasicMaterial({color:0x514846});
  this.lip=new T.MeshBasicMaterial({color:0x0f0d17});
  // Long tapered base and a readable neck keep the shape from
  // resembling a floating black ball, even with the lower part veiled.
  this.form(this.root,new T.LatheGeometry([
   [0,-.267],[.023,-.235],[.078,-.198],[.107,-.139],
   [.115,-.081],[.124,-.032],[.130,.023],[.074,.072],[.050,.127],[0,.136],
  ].map(([r,y])=>new T.Vector2(r,y)),low?17:26),this.ink,v(),v(1,1,.71));
  const sphere=new T.SphereGeometry(1,low?14:24,low?10:17);
  this.form(this.head,sphere,this.ink,v(0,.008,0),v(.105,.110,.096),'墨影 · 凝成的额与颌');
  const theCheek=this.form(this.head,sphere,this.ink,v(0,-.038,.019),v(.086,.061,.081));
  theCheek.rotation.x=-.21;
  for(const side of [-1,1]){
   const arm=new T.CatmullRomCurve3([
    v(side*.100,.031,.015),v(side*.145,-.035,.048),v(side*.126,-.063,.101),v(side*.074,-.022,.113),
   ],false,'centripetal');
   this.form(this.root,new T.TubeGeometry(arm,low?8:13,.025,low?5:8,false),this.ink,v(),v(1,1,1),'墨影 · 抱住渐拢的阴气');
   this.form(this.root,sphere,this.ink,v(side*.068,-.017,.115),v(.020,.028,.031));
   const face=this.form(this.head,sphere,this.eyes,v(side*.041,.028,.088),v(.021,.009,.012),'墨影 · 畏缩的目光');
   face.rotation.z=side*.13;
  }
  this.opening=this.form(this.head,sphere,this.lip,v(0,-.046,.093),v(.025,.009,.009),'墨影 · 吐阴气的口');
  this.mouth.name='阴气起点 · 随头口位';
  this.mouth.position.set(0,-.046,.103);
  this.head.add(this.mouth);
  this.root.visible=false;
  parent.add(this.root);
 }
 private form(parent:T.Object3D,geo:T.BufferGeometry,mat:T.Material,p:T.Vector3,scale:T.Vector3,name=''){
  const mesh=new T.Mesh(geo,mat);
  if(name)mesh.name=name;
  mesh.position.copy(p);mesh.scale.copy(scale);this.meshGeo.add(geo);parent.add(mesh);
  return mesh;
 }
 pose(pressure:number,body:number,clock:number,fade:number){
  const amount=s(pressure,netShadeGather,netShadeBreath);
  this.root.visible=body>.0001&&amount>.01;
  if(!this.root.visible)return false;
  const breath=s(pressure,netShadeBreath,netShadeBreath+.24)*fade;
  const drift=this.reduced?0:Math.sin(clock*3.55);
  this.root.scale.setScalar(body*amount);
  this.neck.rotation.z=.043*(1-breath);
  this.head.rotation.x=.24*(1-amount)+.065*(1-breath)+.009*drift*breath;
  this.head.rotation.y=.033*drift*(1-.42*breath);
  this.opening.scale.y=.009+.011*breath;
  this.ink.uniforms.exhale.value=breath;
  return true;
 }
 // Position is returned in the net's local coordinates. The parent
 // already supplies the real centre, never the camera.
 mouthAt(out:T.Vector3){
  this.head.updateMatrix();this.neck.updateMatrix();this.root.updateMatrix();
  return out.copy(this.mouth.position).applyMatrix4(this.head.matrix).applyMatrix4(this.neck.matrix).applyMatrix4(this.root.matrix);
 }
 hide(){this.root.visible=false}
 dispose(){
  this.hide();this.root.removeFromParent();this.root.clear();
  for(const g of this.meshGeo)g.dispose();
  this.meshGeo.clear();this.ink.dispose();this.eyes.dispose();this.lip.dispose();
 }
}
