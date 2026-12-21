import * as T from 'three';

const paint=(color:number,roughness=.82)=>new T.MeshStandardMaterial({color,roughness});
const shape = new T.BoxGeometry(1,1,1);
const decal = new T.BoxGeometry(1,1,1);
const beamPaint=paint(0x5b332a);
const footPaint=paint(0x8f8074);
const tablePaint=paint(0x7a4932);
const ceramic=paint(0x578f80,.57);
const clay=paint(0xa06c4e,.69);
const brass=paint(0xb38649,.56);
const linen=new T.MeshStandardMaterial({color:0x9c453a,roughness:.91,side:T.DoubleSide});
const binding=new T.MeshStandardMaterial({color:0xcfac75,roughness:.92,side:T.DoubleSide});

function object(group:T.Group,geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,sx=1,sy=1,sz=1){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
const box=(group:T.Group,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>object(group,shape,material,x,y,z,w,h,d);

export class TeaQuarter {
  private cloth:T.PlaneGeometry;
  private seam:T.PlaneGeometry;
  private drifts:T.InstancedMesh;
  private dummy=new T.Object3D();
  private previous=-1;
  constructor(scene:T.Scene,ground:(x:number,z:number,y:number)=>number){
    const g=new T.Group();g.name='青溪镇 · 茶寮与青石街';g.position.set(-6.18,52,553.9);scene.add(g);
    this.waypost(scene,ground);
    // Put the back wall on the outside of the square and leave Ah Lan,
    // centre lane, and stairs physically open.
    for(const x of [-2.25,1.32])for(const z of [-2.04,2.04]){
      box(g,footPaint,x,.11,z,.34,.22,.34);
      box(g,beamPaint,x,1.38,z,.145,2.70,.145);
      box(g,tablePaint,x,.34,z,.19,.07,.19);
    }
    for(const z of [-2.04,2.04]){
      const rail=box(g,beamPaint,-.465,2.66,z,3.98,.11,.16);rail.rotation.z=-.072;
    }
    for(const x of [-2.25,1.32])box(g,beamPaint,x,2.64,0,.14,.11,4.36);
    this.cloth=new T.PlaneGeometry(4.20,4.39,15,12).rotateX(-Math.PI/2);
    this.seam=new T.PlaneGeometry(4.18,.067,15,1).rotateX(-Math.PI/2);
    const cloth=object(g,this.cloth,linen,-.47,2.72,0);
    cloth.frustumCulled=false;
    object(g,this.seam,binding,-.47,2.723,2.127).frustumCulled=false;
    const plank=box(g,tablePaint,-1.40,.83,-.29,1.23,.092,2.56);plank.name='茶案';
    for(const x of [-1.92,-.93])for(const z of [-1.37,.8])box(g,beamPaint,x,.42,z,.10,.80,.1);
    box(g,tablePaint,-1.42,.37,-.27,1.05,.061,2.3);
    const pot=new T.LatheGeometry([
      new T.Vector2(0,0),new T.Vector2(.107,0),new T.Vector2(.135,.058),new T.Vector2(.141,.118),new T.Vector2(.097,.196),new T.Vector2(.054,.203),new T.Vector2(0,.213)
    ],24);
    object(g,pot,ceramic,-1.42,.88,.42,1.2,1.2,1.2);
    const handle=object(g,new T.TorusGeometry(.089,.014,7,22,Math.PI*1.44),ceramic,-1.65,1.0,.42);
    handle.rotation.z=Math.PI*.26;
    const spout=object(g,new T.CylinderGeometry(.033,.052,.166,12),ceramic,-1.21,1.029,.42);spout.rotation.z=-.93;
    const cup=new T.LatheGeometry([new T.Vector2(0,0),new T.Vector2(.053,0),new T.Vector2(.075,.045),new T.Vector2(.08,.09),new T.Vector2(.064,.091),new T.Vector2(.063,.023),new T.Vector2(0,.018)],18);
    for(const [x,z,m] of [[-1.29,-.20,ceramic],[-1.51,-.47,clay],[-1.60,-.71,brass]] as const)object(g,cup,m,x,.882,z);
    for(const [x,z] of [[.63,.83],[.56,-1.27]]){
      box(g,tablePaint,x,.347,z,.53,.077,.41);
      for(const dx of [-.192,.192])for(const dz of [-.13,.13])box(g,beamPaint,x+dx,.17,z+dz,.053,.34,.058);
    }
    const border=new T.InstancedMesh(decal,new T.MeshStandardMaterial({roughness:.97,vertexColors:false}),76);
    border.position.set(0,52.009,561);
    border.receiveShadow=true;border.name='石巷 · 排水边与走街拼石';
    const tones=[0xaf9a7c,0xb4a187,0xa18e76,0xbbaa90];
    for(let i=0;i<76;i++){
      const row=Math.floor(i/2),sign=i%2?-1:1;
      this.dummy.position.set(sign*(2.03+Math.sin(i*17.9)*.037),0,6.05-row*.48);
      this.dummy.rotation.set(0,Math.sin(row*13.3)*.034,0);
      this.dummy.scale.set(.45,.027,.446);this.dummy.updateMatrix();
      border.setMatrixAt(i,this.dummy.matrix);border.setColorAt(i,new T.Color(tones[i%4]));
    }
    scene.add(border);
    const blade=new T.BufferGeometry();
    blade.setAttribute('position',new T.Float32BufferAttribute([0,0,-1,-.46,.04,-.24,-.63,.12,.38,-.25,.19,.88,.19,.13,.91,.56,.03,.2,.39,0,-.48,0,.2,.11],3));
    blade.setIndex([0,1,7,1,2,7,2,3,7,3,4,7,4,5,7,5,6,7,6,0,7]);blade.computeVertexNormals();
    this.drifts=new T.InstancedMesh(blade,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.84,emissive:0x2a0b0c,emissiveIntensity:.15}),92);
    this.drifts.frustumCulled=false;
    this.drifts.name='青溪镇 · 临街落花';scene.add(this.drifts);
    for(let i=0;i<this.drifts.count;i++)this.drifts.setColorAt(i,new T.Color([0xf2b6aa,0xe9989e,0xf2c7bb,0xc97787,0xe9aa86][i%5]));
    this.update(0,new T.Vector3(0,52,560));
  }
  private waypost(scene:T.Scene,ground:(x:number,z:number,y:number)=>number){
    // Diegetic bearings for players who choose not to open the map or
    // speak to the innkeeper. Nothing here blocks the approach to the stairs.
    const x=3.05,z=551.64,y=ground(x,z,52.4);
    const g=new T.Group();g.position.set(x,y,z);g.name='青溪镇 · 三岔路牌';scene.add(g);
    box(g,footPaint,0,.09,0,.47,.18,.48);
    box(g,beamPaint,0,1.29,0,.138,2.62,.138);
    for(const [label,height,direction] of [['风磨村',2.02,-1],['望烽站',1.67,0],['白石渡',1.32,1]] as const){
      const offset=direction*.39;
      const board=box(g,tablePaint,offset,height,.088,1.09,.244,.072);
      board.name=label;
      box(g,brass,offset,height+.102,.125,1.05,.015,.021);
      box(g,brass,offset,height-.103,.125,1.05,.015,.021);
      if(typeof document==='undefined')continue;
      const sheet=document.createElement('canvas');sheet.width=256;sheet.height=56;
      const ctx=sheet.getContext('2d');if(!ctx)continue;
      ctx.fillStyle='#e1c49c';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 25px "Noto Serif CJK SC","Microsoft YaHei",sans-serif';
      ctx.fillText(direction<0?'← '+label:direction>0?label+' →':'↑ '+label,128,30);
      const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
      const face=object(g,new T.PlaneGeometry(1.02,.22),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),offset,height,.129);
      face.castShadow=false;
    }
  }
  update(t:number,player:T.Vector3){
    const show=Math.hypot(player.x,player.z-554)<105&&Math.abs(player.y-52)<85;
    this.drifts.visible=show;
    if(!show||t===this.previous)return;
    this.previous=t;
    for(const [geometry,zOff] of [[this.cloth,0],[this.seam,2.127]] as const){
      const p=geometry.getAttribute('position');
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i)+zOff;
        const sag=.14*(1-(x/2.12)**2),wind=.065*Math.sin(z*2.4+t*2.2+x*.7)*Math.min(1,Math.abs(z)*.44);
        p.setY(i,-x*.115-sag+wind);
      }
      p.needsUpdate=true;geometry.computeVertexNormals();
    }
    for(let i=0;i<this.drifts.count;i++){
      const seed=i*2.399963,progress=(i*.61803399+t*(.069+.013*Math.sin(seed)))%1;
      const bank=i%2===0?1:-1;
      const x=bank*(3.5+Math.sin(seed)*2.2)+progress*2.76+Math.sin(t*1.32+seed)*1.13;
      const y=52.10+(1-progress)*5.9;
      const z=558.8+Math.cos(seed*.57)*12.7+Math.sin(t*.52+seed)*1.65;
      const fade=Math.min(1,progress*10,(1-progress)*13);
      this.dummy.position.set(x,y,z);
      this.dummy.rotation.set(seed+t*(.56+i%3*.23),seed*.73+t*.36,seed*.8+t*.61);
      this.dummy.scale.setScalar((.038+(i%7)*.0064)*fade);
      this.dummy.updateMatrix();this.drifts.setMatrixAt(i,this.dummy.matrix);
    }
    this.drifts.instanceMatrix.needsUpdate=true;
  }
}
