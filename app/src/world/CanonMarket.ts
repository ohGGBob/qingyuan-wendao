import * as T from 'three';
import {Atelier,PI,sin,cos,rot,texture,seedGenerator,type XYZ} from './CanonAtelier';

type Point=(u:number,v:number,b:number)=>XYZ;
type Lamp=(x:number,top:number,z:number,size:number)=>void;
const colors=[0xb85732,0x26685f,0xbb8332,0x904233,0x586579,0x873f34,0x326e5c,0x885636];
const signs=['茶坊','米行','酒楼','布庄','脚店','纸铺','药堂','客栈'];

/** Local calligraphy on a small atlas, not labels floating over the street. */
function plaque(){
  const map=texture(1024,192,c=>{
    c.textBaseline='middle';c.textAlign='center';c.font='bold 62px KaiTi, STKaiti, "Noto Serif CJK SC", serif';
    for(let i=0;i<signs.length;i++){
      c.save();c.translate(256*(i%4),96*Math.floor(i/4));
      c.fillStyle=i===6?'#284d42':i===1||i===3?'#452d26':'#281e1b';c.fillRect(0,0,256,96);
      c.strokeStyle='#c88d4d';c.lineWidth=2;c.strokeRect(4,4,248,88);
      c.fillStyle='#f4d28c';
      c.fillText(signs[i][0],85,51);c.fillText(signs[i][1],171,51);
      for(const dx of [25,231]){
        c.save();c.translate(dx,48);c.rotate(.7854);c.strokeRect(-6,-6,12,12);c.restore();
      }
      c.restore();
    }
  });
  const m=new T.MeshBasicMaterial({map});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_MAP
        float glyph=instanceColor.r;
        vMapUv=(uv*.98+.01+vec2(mod(glyph,4.),1.-floor(glyph/4.)))*vec2(.25,.5);
      #endif
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','');
  };
  return m;
}
/** Tensioned awning with a soft scalloped edge, and a woven border. */
function awning(a:Atelier){
  const g=new T.PlaneGeometry(1,1,24,10);
  const pos=g.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=.5-pos.getY(i),t=Math.min(1,v/.8);
    const z=t*1.62-.06*(v>.8?1:0);
    pos.setXYZ(i,u, -.445*t-.24*sin(t*PI)-.12*(1-u*u*4)*t-
      (v>.8?((v-.80)*1.17+.065*Math.abs(sin(PI*u*6))):0),z);
  }
  g.computeVertexNormals();g.userData.motionExtent=.1;
  const tex=texture(384,192,c=>{
    c.fillStyle='#d8d4c7';c.fillRect(0,0,384,192);
    for(let i=0;i<12;i++){
      const x=i*32;
      const tint=c.createLinearGradient(x,0,x+32,0);
      tint.addColorStop(0,'#b5aea2');tint.addColorStop(.4,'#f7f3e7');tint.addColorStop(1,'#c6c0b8');
      c.fillStyle=tint;c.fillRect(x,0,32,192);
    }
    for(const y of [9,14,155,177,186]){
      c.fillStyle=y===155?'#726c60':'#ffffff';c.fillRect(0,y,384,y===177?4:2);
    }
    c.strokeStyle='#fff9dd';c.lineWidth=1.6;
    for(let j=0;j<24;j++){
      c.save();c.translate(j*16+8,167);c.rotate(.7854);c.strokeRect(-4,-4,8,8);c.restore();
    }
  });
  const mat=new T.MeshLambertMaterial({map:tex,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.wind=a.time;
    s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float w=(1.-uv.y)*sin(uv.x*10.+wind*1.8+instanceMatrix[3].z);
      transformed.z+=w*.061;transformed.y+=w*.037;
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.198,.121,.09);
      #include <opaque_fragment>
    `);
  };
  return {g,mat};
}
export function marketKit(a:Atelier,lamp:Lamp){
 const sign=plaque(),panel=new T.PlaneGeometry(1,1);
 const {g,mat}=awning(a);
 const r=seedGenerator(4681901);
 a.every((_t,n)=>{sign.color.setRGB(.914-.31*n,.841-.29*n,.682-.16*n)});
 function facade(pt:Point,q:T.Quaternion,w:number,d:number,floor:number,variant:number,shop:boolean){
   const label=shop?[0,1,2,3,4,5,7][variant%7]:6;
   const zz=d*.5;
   a.at('铺匾',panel,sign,new T.Color(label,1,1),...pt(0,floor-.109,zz+.365),1.98,.448,1,q,false,82);
   if(!shop)return;
   const width=variant%2===1?3.34:2.76;
   const side=w*.312;
   const canopy=(x:number,y:number,z:number,width:number,shade:number)=>{
     a.at('布篷',g,mat,shade,...pt(x,y,z),width,1,1,q,true,90);
     const rim:XYZ[]=[];
     for(const s of [-1,1]){
       const h=pt(x+s*width*.474,y-.471,z+1.62);
       a.line(pt(x+s*width*.405,y-1.33,z+.03),h,.052,0x90623d,false,true,78);
       rim.push(h);
     }
     a.line(rim[0],rim[1],.045,0xc19152,false,false,78);
   };
   canopy(side,2.73,zz+.15,width,colors[variant%colors.length]);
   if(variant%3===2)canopy(-side,2.71,zz+.14,width,0xeead55);
   a.box(0x956440,...pt(side,.96,zz+1.25),width*.88,.132,.72,q,true,77);
   for(const t of [-1,1]){
     a.box(0x624029,...pt(side+t*width*.36,.496,zz+1.31),.121,.976,.527,q,true,78);
     a.box(0x805537,...pt(side,.739,zz+1.49),width*.76,.227,.11,q,false,78);
   }
   for(let j=-1;j<=1;j++){
     const x=side+j*.729,z=zz+1.34;
     for(const s of [-1,1]){
       a.box(0xb0875a,...pt(x+s*.322,1.142,z),.036,.218,.54,q,false,78);
       a.box(0xc39356,...pt(x,1.151,z+.234*s),.63,.188,.04,q,false,78);
     }
     const fruit=[0xcb4a24,0xd38e31,0x94aa43,0x98934f,0xe5af54][(variant+j+1)%5];
     for(let i=0;i<19;i++){
       const angle=i*2.40,radius=.255*Math.sqrt(i/19);
       const u=x+cos(angle)*radius,b=z+sin(angle)*radius*.673;
       a.at('果蔬',a.ball,a.mat,new T.Color(fruit).multiplyScalar(r(.70,1.3)),...pt(u,1.321-i*.0073,b),.084,.076,.084,rot(angle),false,62);
     }
   }
 }
 function wheel(x:number,y:number,z:number,radius:number){
   const rim=0x533528;
   for(let j=0;j<16;j++){
     const t=j*PI/8;
     const p=(u:number):XYZ=>[x,y+radius*sin(u),z+radius*cos(u)];
     a.line(p(t),p(t+PI/8),.054,rim,false,true,82);
     if(j%2===0)a.line([x,y,z],p(t),.033,0xb18050,false,false,82);
   }
   a.line([x-.147,y,z],[x+.147,y,z],.105,0x865735);
 }
 function handcart(x:number,z:number,scale:number){
   const y=a.terrain(x,z);
   a.ops.slab(x,z,y+.68*scale,1.12*scale,1.65*scale,.245*scale,0x895838);
   for(const s of [-1,1]){
     wheel(x+s*scale*.704,y+.53*scale,z,.52*scale);
     for(let j=0;j<3;j++){
       a.box(j%2===0?0xb38952:0x966439,x+s*.555*scale,y+(.71+j*.17)*scale,z,.071,.14*scale,1.77*scale);
       a.box(0xa87840,x,y+(.71+j*.17)*scale,z+s*.816*scale,1.17*scale,.143*scale,.091);
     }
     for(const b of [-1,1])a.box(0x72482c,x+s*.581*scale,y+.91*scale,z+b*.761*scale,.078,.704*scale,.081);
     a.line([x+s*.474*scale,y+.535*scale,z],[x+s*.474*scale,y+.899*scale,z+scale*2.4],.056,0x996339);
   }
   for(let j=0;j<5;j++){
     const b=z+scale*(j%3-1)*.466;
     a.at('行包',a.ball,a.mat,j%2?0xd2ac6a:0x688271,x+scale*r(-.19,.18),y+scale*(1.01+(j>2?.254:0)),b,.44,.29,.385,rot(j,.15,.17),true,82);
   }
 }
 function nightMarket(){
   a.district='青牛镇';
   handcart(-81.44,650.68,.949);
   handcart(-98.8,666.51,.85);
   // Catenary made in short sections between the existing shop eaves.
   for(const [x,z] of [[-109,666.17],[-85,657],[-61,650.24]]){
     const base=a.terrain(x,z)+4.08;
     const center=(t:number):XYZ=>[x+2.81*t,base-.55*sin(t*PI),z-6.94+14.45*t];
     for(let j=0;j<14;j++)a.line(center(j/14),center((j+1)/14),.018,0x523628,false,false,94);
     for(let j=1;j<=7;j++)lamp(...center(j/8),j%2?.49:.37);
     for(const t of [0,1]){
       const [u,y,v]=center(t);
       a.line([u,y-1.89,v],[u,y+.21,v],.063,0x774925);
     }
   }
 }
 return {facade,nightMarket};
}
