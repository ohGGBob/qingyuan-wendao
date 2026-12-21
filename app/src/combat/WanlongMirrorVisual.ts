import {
 AmbientLight,BoxGeometry,type BufferGeometry,Color,ConeGeometry,CylinderGeometry,DirectionalLight,Group,IcosahedronGeometry,
 Mesh,MeshBasicMaterial,MeshStandardMaterial,PerspectiveCamera,PlaneGeometry,
 RingGeometry,Scene,Vector3,Vector4,WebGLRenderTarget,type WebGLRenderer,
} from 'three';
import type {WanlongWatchCore} from './WanlongWatchCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const gem=new IcosahedronGeometry(1,1),box=new BoxGeometry(1,1,1);
function place(g:Scene|Group,m:MeshStandardMaterial|MeshBasicMaterial,x:number,y:number,z:number,w:number,h:number,d:number,geometry:BufferGeometry=box){
 const a=new Mesh(geometry,m);a.position.set(x,y,z);a.scale.set(w,h,d);g.add(a);return a;
}

export class WanlongMirrorVisual {
 readonly root=new Group();
 readonly lensScene=new Scene();
 readonly sceneCamera=new PerspectiveCamera(65,1.6,.08,31);
 readonly target=new WebGLRenderTarget(256,160,{depthBuffer:true});
 readonly display:Mesh<PlaneGeometry,MeshBasicMaterial>;
 readonly anomaly=new Group();
 readonly beadProps:Mesh[]=[];
 frames=0;
 private next=0;
 private selected=-1;
 private oldViewport=new Vector4();
 private oldScissor=new Vector4();
 private looking=new Vector3();
 private readonly offTint=new Color(0x232c39);
 private readonly onTint=new Color(0xe4f1ff);

 constructor(readonly desk:Vector3,readonly sites:readonly Vector3[]){
  const silver=new MeshStandardMaterial({color:0x9fbacd,roughness:.39,metalness:.26});
  const charcoal=new MeshStandardMaterial({color:0x303d4f,emissive:0x202a35,emissiveIntensity:.33,roughness:.69});
  const glow=new MeshStandardMaterial({color:0xafc9d9,emissive:0x7da7bc,emissiveIntensity:.66,roughness:.28});
  const panel=new Group();this.root.add(panel);
  panel.position.copy(desk).add(V(0,.99,-1.44));
  place(panel,charcoal,0,0,-.05,2.85,1.80,.17);
  place(panel,silver,-1.44,0,.02,.065,1.82,.095);
  place(panel,silver,1.44,0,.02,.065,1.82,.095);
  place(panel,silver,0,-.91,.02,2.91,.059,.095);
  place(panel,silver,0,.91,.02,2.91,.059,.095);
  const relief=new MeshStandardMaterial({color:0x7398aa,roughness:.47,metalness:.32,emissive:0x39505b,emissiveIntensity:.27});
  for(const s of [-1,1]){
   place(panel,relief,s*1.50,.01,.03,.114,1.97,.16);
   for(const v of [-1,1]){
    const rosette=place(panel,silver,s*1.43,v*.91,.107,.122,.102,.093,gem);rosette.rotation.z=.35;
   }
   place(panel,silver,s*1.12,-.74,-.015,.095,1.62,.096);
   place(panel,charcoal,s*1.14,-1.04,-.04,.52,.19,.45);
  }
  this.display=new Mesh(new PlaneGeometry(2.80,1.75),new MeshBasicMaterial({color:this.offTint,toneMapped:false}));
  this.display.position.z=.052;panel.add(this.display);
  this.target.texture.name='live-practice-feed-only-not-a-standin-image';

  for(const site of sites){
   const stand=place(this.root,charcoal,site.x,.27+site.y,site.z,.34,.54,.34,new CylinderGeometry(.31,.5,1,6));
   stand.rotation.y=.36;
   const bead=place(this.root,glow,site.x,.69+site.y,site.z,.19,.19,.19,gem);
   bead.visible=false;this.beadProps.push(bead);
  }
  this.lensScene.background=new Color(0x375b73);
  this.lensScene.add(new AmbientLight(0xb2c5dd,2.0));
  const moon=new DirectionalLight(0xb9e2ff,1.11);moon.position.set(-5,9,4);this.lensScene.add(moon);
  const dirt=new MeshStandardMaterial({color:0x647e72,roughness:.91});
  const rocky=new MeshStandardMaterial({color:0x596a77,roughness:.85});
  const dark=new MeshStandardMaterial({color:0x324e54,roughness:.84});
  const leaves=new MeshStandardMaterial({color:0x3a5865,roughness:.89});
  const soil=place(this.lensScene,dirt,desk.x,desk.y-.10,desk.z-8.85,24,.2,23);
  soil.receiveShadow=false;
  for(let i=0;i<14;i++){
   const s=i%2?1:-1, a=8.6-.12*(i%5), z=desk.z-i*.91-4.8,h=.75+.22*(i%4);
   const x=desk.x+s*a;
   place(this.lensScene,rocky,x,desk.y+.56,z,.32,h,1.18,gem).rotation.y=i*.91;
   place(this.lensScene,dark,x+s*.57,desk.y+1.17,z+.35,.27,2.21,.25,new CylinderGeometry(.08,.15,1,6));
   place(this.lensScene,leaves,x+s*.44,desk.y+2.68,z+.45,1.43,2.65,1.3,new ConeGeometry(1,1,7));
  }
  this.lensScene.add(this.anomaly);
  const swirl=new MeshBasicMaterial({color:0xc5e2fd,transparent:true,depthWrite:false,opacity:.85,side:2});
  for(let i=0;i<7;i++){
   const a=new Mesh(new RingGeometry(.50+i*.078,.55+i*.083,35,1,i*.479,4.25),swirl);
   a.rotation.z=i*.65;this.anomaly.add(a);
  }
  this.anomaly.visible=false;
 }

 update(c:WanlongWatchCore,t:number,renderer:WebGLRenderer){
   for(let i=0;i<this.beadProps.length;i++){
    const b=this.beadProps[i];b.visible=c.stationed[i];b.rotation.y=t*(c.enabled?2.7:.23)+i*.87;
   }
   this.display.material.color.copy(c.enabled?this.onTint:this.offTint);
   const hasLive=this.display.material.map!==null;
   if(hasLive!==c.enabled){this.display.material.map=c.enabled?this.target.texture:null;this.display.material.needsUpdate=true;}
   if(!c.enabled)return;
   const flip=c.selected!==this.selected;
   if(!flip&&t<this.next)return;
   this.selected=c.selected;this.next=t+.124;
   this.anomaly.visible=c.pulse;
   this.anomaly.position.copy(c.anomaly);this.anomaly.rotation.y=.59+t*.38;
   for(let i=0;i<this.anomaly.children.length;i++)this.anomaly.children[i].rotation.z=t*(i%2?5:-4)+i;
   this.sceneCamera.position.copy(c.sites[c.selected]).add(V(0,1.22,.04));
   this.looking.copy(this.sceneCamera.position).addScaledVector(c.aim[c.selected],6.9);this.looking.y-=.34;
   this.sceneCamera.lookAt(this.looking);this.sceneCamera.updateMatrixWorld();

   const oldTarget=renderer.getRenderTarget(),oldAuto=renderer.autoClear,scissorTest=renderer.getScissorTest();
   renderer.getViewport(this.oldViewport);renderer.getScissor(this.oldScissor);
   try {
    renderer.setRenderTarget(this.target);
    renderer.setViewport(0,0,this.target.width,this.target.height);
    renderer.setScissorTest(false);renderer.autoClear=true;
    renderer.render(this.lensScene,this.sceneCamera);
    this.frames++;
   } finally {
    renderer.setRenderTarget(oldTarget);
    renderer.setViewport(this.oldViewport);renderer.setScissor(this.oldScissor);
    renderer.setScissorTest(scissorTest);renderer.autoClear=oldAuto;
   }
 }
}
