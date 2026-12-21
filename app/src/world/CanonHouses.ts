import * as T from 'three';
import {marketKit} from './CanonMarket';
import {Atelier,Q,V,PI,abs,sin,cos,max,min,rot,texture,seedGenerator,type XYZ} from './CanonAtelier';

const ash=0x624135, lacquer=0x84392b, beam=0x472e2a, ridge=0x384453, gold=0xd4a55b;
const signCloth=[0xa83d29,0xac7031,0x28574d,0x913339,0x39606a,0xc38932];

/** Sun-bleached timber, overlap lips and gritty earth. Generated once, locally. */
function paintSurfaces(){
  const r=seedGenerator(393811);
  const plaster=texture(256,192,c=>{
    c.fillStyle='#fff8e9';c.fillRect(0,0,256,192);
    for(let i=0;i<1800;i++){
      c.fillStyle='rgba(124,92,60,'+r(.02,.08)+')';c.fillRect(r(0,256),r(0,192),r(1,10),r(1,6));
    }
    for(let y=0;y<192;y+=46)for(let i=0;i<60;i++){
      c.fillStyle='rgba(100,70,40,'+r(.01,.14)+')';c.fillRect(r(0,256),y,r(.25,3),r(2,18))
    }
    const g=c.createLinearGradient(0,0,0,192);g.addColorStop(0,'rgba(60,44,23,.5)');g.addColorStop(.31,'rgba(80,44,27,.0)');g.addColorStop(.80,'rgba(80,44,27,.04)');g.addColorStop(1,'rgba(88,64,43,.55)');
    c.fillStyle=g;c.fillRect(0,0,256,192);
  });
  const tiles=texture(512,256,c=>{
    c.fillStyle='#414853';c.fillRect(0,0,512,256);
    for(let i=0;i<32;i++){
      const x=i*16;
      for(let j=0;j<12;j++){
        const y=j*22-3;
        const g=c.createLinearGradient(x,y,x+16,y);g.addColorStop(0,'#586164');g.addColorStop(.18,'#f7f7f5');g.addColorStop(.33,'#aaafb6');g.addColorStop(.54,'#7e8d94');g.addColorStop(1,'#9da6ab');
        c.fillStyle=g;c.fillRect(x,y,16,21);
        c.fillStyle='rgba(36,41,54,'+r(0,.28)+')';c.fillRect(x,y,16,21);
        c.fillStyle='#c2b6a4';c.fillRect(x+1,y+19.3,3.8,.9);
      }
    }
  });
  const window=texture(256,256,c=>{
    c.fillStyle='#efc27d';c.fillRect(0,0,256,256);
    const g=c.createRadialGradient(98,165,8,90,146,165);g.addColorStop(0,'#fff2c7');g.addColorStop(1,'#b57945');c.fillStyle=g;c.fillRect(0,0,256,256);
    c.strokeStyle='#44251f';c.lineWidth=16;c.strokeRect(0,0,256,256);c.lineWidth=7;
    for(const z of [27,59,127,197,229]){
      c.beginPath();c.moveTo(z,0);c.lineTo(z,256);c.stroke();
    }
    for(const z of [26,78,172,230]){
      c.beginPath();c.moveTo(0,z);c.lineTo(256,z);c.stroke();
    }
    c.save();c.translate(127,125);c.rotate(PI/4);c.lineWidth=6;c.strokeRect(-31,-31,62,62);c.restore();
  });
  const flag=texture(128,256,c=>{
    c.fillStyle='#f9eeda';c.fillRect(0,0,128,256);c.strokeStyle='#403126';c.lineWidth=5;c.strokeRect(9,9,110,238);c.lineWidth=2;c.strokeRect(15,15,98,226);
    c.translate(64,131);c.beginPath();c.arc(0,0,37,0,PI*2);c.lineWidth=3;c.stroke();c.rotate(PI*.25);c.strokeRect(-17,-17,34,34);
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(20,-8);c.lineTo(31,0);c.lineTo(20,8);c.lineWidth=4;c.stroke();c.rotate(PI*.5);
    }
  });
  return {
    wall:new T.MeshLambertMaterial({map:plaster}),
    roof:new T.MeshLambertMaterial({map:tiles,side:T.DoubleSide}),
    pane:new T.MeshBasicMaterial({map:window,color:0x977e6b}),
    flag:new T.MeshLambertMaterial({map:flag,side:T.DoubleSide,emissive:0x240d03})
  };
}

/** Pitched eaves. The middle bows while the four corners lift. The side slope
 * meets the long slope exactly at the two diagonal hip rafters. */
function tiledRoof(){
  const p:number[]=[],u:number[]=[],idx:number[]=[];
  for(let side=0;side<4;side++){
    const nx=side%2?8:28,ny=9,s=side<2?1:-1;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const t=j/ny,v=2*i/nx-1;
      const x=side%2?s*(.61+.39*t):v*(.61+.39*t),z=side%2?v*t:s*t;
      const y=(1-t)**1.65+.145*abs(x)**6+.194*abs(x)**6*abs(z)**2;
      const a=p.length/3;p.push(x,y,z);u.push(.5+(side%2?z*.32:x*.5),1-t);
      if(i&&j){
        if((s===1)!==!!(side%2))idx.push(a-nx-2,a-1,a-nx-1,a-1,a,a-nx-1);
        else idx.push(a-nx-2,a-nx-1,a-1,a-1,a-nx-1,a);
      }
    }
  }
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(p,3));
  out.setAttribute('uv',new T.Float32BufferAttribute(u,2));out.setIndex(idx);out.computeVertexNormals();
  return out;
}
const profile=(coords:number[][])=>new T.LatheGeometry(coords.map(pair=>new T.Vector2(pair[0],pair[1])),12);
const lampShape=profile([[0,-.5],[.26,-.49],[.39,-.36],[.43,-.08],[.43,.08],[.39,.36],[.26,.49],[0,.5]]);
const jarShape=profile([[0,0],[.35,0],[.46,.22],[.51,.51],[.48,.69],[.40,.8],[.29,.84],[.29,.94],[.36,.96],[.36,1],[.243,1],[.24,.92],[0,.88]]);
const tileShape=tiledRoof(),sheet=new T.PlaneGeometry(1,1);
const banner=new T.PlaneGeometry(1,1,4,7).translate(0,-.5,0);

export type Footprint=[number,number,number,number];
export function raiseHouses(a:Atelier){
  const {terrain,ops}=a;
  const paints=paintSurfaces();
  const structures:Footprint[]=[];
  const lamps=new T.MeshBasicMaterial({color:0xff6028});
  a.every((t,n)=>{
    const v=.76+n*.39+.045*sin(1.63*t)+.016*cos(7.03*t);
    lamps.color.setRGB(2.54*v,.414*v,.067*v);
    paints.pane.color.setRGB(.52+1.2*n,.46+.84*n,.50+.48*n);
  });
  paints.flag.onBeforeCompile=s=>{
    s.uniforms.t=a.time;
    s.vertexShader='uniform float t;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float w=-position.y;
      float b=t*1.6+instanceMatrix[3].x*.28;
      transformed.z+=w*(.18*sin(5.*w+b)+.036*cos(position.x*6.-2.4*b));
      transformed.x+=w*(.17+.2*cos(w*2.+b));
    `);
  };
  const jar=(x:number,y:number,z:number,h:number,c:number)=>a.at('陶瓮',jarShape,a.mat,c,x,y,z,h*.83,h,h*.83,rot(.73),true,62);
  const lamp=(x:number,top:number,z:number,size:number)=>{
    a.line([x,top,z],[x,top-.61*size,z],.028*size,beam,false,false,67);
    a.at('纸笼',lampShape,lamps,0xffffff,x,top-.85*size,z,.82*size,size,.82*size,rot(),false,135);
    for(const h of [.38,1.34])a.at('铜盖',a.pole,a.mat,gold,x,top-h*size,z,.24*size,.092*size,.24*size,rot(),false,67);
    a.line([x,top-1.4*size,z],[x,top-1.85*size,z],.049*size,0xc43719,false,false,67);
  };
  const market=marketKit(a,lamp);
  function roof(x:number,y:number,z:number,w:number,d:number,h:number,q:T.Quaternion,tint:number){
    const pt=(u:number,v:number,b:number):XYZ=>new V(u,v,b).applyQuaternion(q).add(new V(x,y,z)).toArray();
    a.at('黛瓦飞檐',tileShape,paints.roof,tint,x,y,z,w,h,d,q);
    a.box(ridge,...pt(0,h+.068,0),w*1.29,.195,.204,q);
    a.box(beam,...pt(0,.008,0),1.73*w,.14,1.84*d,q);
    for(const s of [-1,1]){
      a.line(pt(.605*w*s,h+.064,0),pt(.678*w*s,h+.34,0),.10,ridge,false,false,82);
      for(const v of [-1,1]){
        let prev=pt(0,-.045,s*d);
        for(let i=1;i<=6;i++){
          const t=i/6,p=pt(w*t*v,h*.339*t**6-.05,s*d);
          a.line(prev,p,.084,beam,false,false,87);prev=p;
        }
        prev=pt(.61*v*w,h+.01,0);
        for(let i=1;i<=6;i++){
          const t=i/6,u=.61+.39*t;
          const p=pt(w*u*v,h*((1-t)**1.65+(.145+.194*t*t)*u**6)+.021,s*d*t);
          a.line(prev,p,.081,ridge,false,false,87);prev=p;
        }
      }
    }
  }

  // Floor, wall and upper tier share the same collision slabs used by the
  // physics camera. The visible shell is procedural; it does not add blockers.
  function house(x:number,z:number,w:number,d:number,turn:number,style:'home'|'shop'|'clinic'|'hall',floors=1,variant=0){
    const q=rot(turn*PI*.5),sw=turn%2!==0,dx=sw?d:w,dz=sw?w:d;
    const y=terrain(x,z),isShop=style==='shop',rural=style==='home';
    const post=rural?ash:isShop?lacquer:0x5b3830;
    const wall=rural?[0xe9bf86,0xcc9968,0xe3b980][variant%3]:isShop?0xe0c59e:0xe5d5b8;
    const tile=rural?0x768089:style==='clinic'?0x64807d:0x576d7b;
    const storey=rural?2.77:isShop?3.16:3.51;
    structures.push([x,z,dx*.5+.57,dz*.5+.57]);
    const pt=(u:number,v:number,b:number):XYZ=>new V(u,v,b).applyQuaternion(q).add(new V(x,y,z)).toArray();
    const box=(u:number,v:number,b:number,W:number,H:number,D:number,c:number,detail=false)=>{
      a.box(c,...pt(u,v,b),W,H,D,q,!detail,detail?78:0);
    };
    ops.slab(x,z,y+.18,dx+.57,dz+.57,1.58,0x8b837e);
    ops.slab(x,z,y+storey*floors+.21,dx,dz,storey*floors+.04,0x815147);
    for(let level=0;level<floors;level++){
      const base=.18+level*storey;
      a.at('粉墙',a.cube,paints.wall,wall,...pt(0,base+storey*.5,0),w+.039,storey,d+.039,q);
      for(const side of [-1,1]){
        const face=(d/2+.04)*side;
        box(0,base+.28,face,w+.15,.55,.115,0x705249);
        box(0,base+storey-.16,face,w+.45,.30,.26,post);
        box(0,base+storey-.32,face+.073*side,w+.34,.046,.28,0xc6955e,true);
        for(let i=0;i<4;i++){
          const u=(i<2?-1:1)*(i===0||i===3?w*.5-.04:w*.165);
          box(u,base+storey*.49,face,.18,storey,.22,post);
          box(u,base+storey-.38,face+.10*side,.39,.165,.32,beam,true);
          const top=base+storey-.49;
          a.line(pt(u,top-.64,face),pt(u,top+.41,face+.65*side),.066,post,false,false,78);
        }
        for(const sign of [-1,1]){
          const pos=sign*w*.335;
          const wh=storey*.415;
          box(pos,base+storey*.49,face+.068*side,w*.218+.11,wh+.15,.114,beam);
          a.at('窗纸',sheet,paints.pane,0xffffff,...pt(pos,base+storey*.49,face+.134*side),w*.216,wh,1,q.clone().multiply(rot(side===1?0:PI)));
          box(pos,base+storey*.49-wh*.5-.04,face+.091*side,w*.243+.16,.08,.27,beam,true);
        }
        const u=side*w*.5;
        box(u,base+.29,0,.16,.56,d,beam);box(u,base+storey-.17,0,.15,.29,d,post);
        box(u,base+storey*.495,0,.146,storey,.146,post);
        for(const f of [-1,1]){
          a.at('侧窗',sheet,paints.pane,0xf0e9d2,...pt(u+.034*side,base+storey*.532,d*f*.244),d*.203,storey*.345,1,q.clone().multiply(rot(side*PI/2)));
        }
        for(const f of [-1,1]){
          box(.406*f,base+1.115,face+.071*side,.795,2.23,.135,f>0?beam:0x543126);
          for(const m of [.34,1.05,1.98])box(.40*f,base+m,face+.16*side,.774,.078,.059,post,true);
          box(.115*f,base+1.21,face+.17*side,.066,.165,.083,gold,true);
        }
      }
      if(level>0)for(const s of [-1,1]){
        box(0,base+.028,s*(d/2+.375),w+.35,.18,.88,beam);
        box(0,base+.89,s*(d/2+.69),w,.095,.1,post);
        for(let j=0;j<=18;j++)box(w*(j/18-.5),base+.46,s*(d/2+.69),.06,.79,.06,post,true);
      }
      if(level<floors-1)roof(...pt(0,base+storey-.06,0),w*.5+1.10,d*.5+1.06,.80,q,tile);
    }
    const cap=storey*floors+.17,h=min(w*.242,2.29);
    roof(...pt(0,cap,0),w*.5+(rural?.79:1.23),d*.5+(rural?.83:1.29),h,q,tile);
    // A pair of tapered roof colliders land on the ridge, not through it.
    for(let i=1;i<=3;i++){
      const t=i*.25,pad=.508;
      ops.slab(x,z,y+cap+h*t*t-.08,dx*(1-pad*t*(sw?2:.72)),dz*(1-pad*t*(sw?.72:2)),max(.08,h*(.125*i)),ridge);
    }
    if(!rural||variant%2===0){
      for(const u of (rural?[-1]:[-1,1]))lamp(...pt(u*w*.35,storey+.16,d*.5+.64),rural?.455:.65);
    }
    if(rural){
      const s=variant%2===0?-1:1;
      const cx=s*w*.334,cz=-d*.234;
      box(cx,cap+h*.62,cz,.49,h*1.45,.47,0x806853);
      box(cx,cap+h*1.34,cz,.61,.177,.61,0x4c403d);
      const stem=pt(cx,cap+h*1.38,cz);
      flues.push(stem);
      for(let j=0;j<3;j++)jar(...pt(w*.355-.51*j,.175,d*.5+.52),.55+(j%2)*.32,[0x9f622f,0xb37554,0x4a6b5b][j]);
      for(let j=0;j<7;j++)a.line(pt(-1.76+.115*j,.22,d*.5+.50),pt(-1.76+.115*j,1.74,d*.5+.16),.047,0xb18048,false,false,62);
    }else{
      const zz=d*.5;
      box(0,storey-.105,zz+.244,2.13,.64,.175,beam);
      for(const v of [storey+.126,storey-.35])box(0,v,zz+.347,2,.047,.065,gold,true);
      if(isShop||style==='clinic'&&turn===1)market.facade(pt,q,w,d,storey,variant,isShop);
      if(isShop){
        box(-w*.384,storey-.34,zz+.81,.09,.105,2.11,ash);
        a.at('商幡',banner,paints.flag,signCloth[variant%signCloth.length],...pt(-w*.384,storey-.395,zz+1.53),.78,1.58,1,q.clone().multiply(rot(PI/2-.15)));
        box(w*.322,.956,zz+.62,2.13,.18,.85,0x83503a);
        for(const p of [-1,1])box(w*.322+p*.83,.55,zz+.62,.13,.85,.59,beam);
        for(let j=0;j<4;j++)jar(...pt(w*.322-.74+j*.49,1.04,zz+.68),.37+.17*sin(j*4.7+variant),[0x408774,0xb97544,0x779785,0x86492d][j]);
      }
    }
  }
  const flues:XYZ[]=[];
  a.district='五里沟';
  house(-160.8,681.4,7.64,4.85,0,'home',1,2);
  house(-141.6,687,6.42,4.66,-1,'home',1,1);
  house(-159,665.5,7.12,4.76,0,'home',1,0);
  house(-172,691,6.48,4.46,1,'home',1,1);
  house(-132,664,7.83,4.98,0,'home',1,1);
  house(-134,697,7.3,4.3,2,'home',1,2);
  a.district='青牛镇';
  for(const [i,x] of [-109,-97,-85,-73,-61].entries()){
    const z=x<-85?657+(-85-x)*.382:657+(-85-x)*.282;
    house(x,z-9.92-(i%2),8.88+(i%2)*.45,5.56,0,'shop',i===1||i===3?2:1,i);
    house(x+2.9,z+10.59+(i%2),7.93,5.51,2,'shop',i===2||i===4?2:1,i+2);
  }
  market.nightMarket();
  a.district='彩霞山';
  house(37.35,540.82,8.54,5.71,0,'clinic');
  house(56.92,560.11,6.24,4.22,2,'clinic');
  house(30.54,555.18,8.5,5.8,1,'clinic');
  house(74.65,567.7,8.65,5.38,-1,'clinic');
  house(29.35,610.07,11.65,6.58,2,'hall',2);
  // A hilltop bell pavilion is visible from both the village and town.
  for(const [x,z,h,size] of [[-187,552,10.6,5.75],[-21,580,7.54,4.38],[81,510,10.9,5.9]]){
    const b=terrain(x,z);
    ops.slab(x,z,b+.45,size,size,6.1,0x958574);
    ops.slab(x,z,b+h*.828,size*.72,size*.72,h*.81,0x8b5849);
    for(let level=0;level<3;level++){
      const w=size*(1-level*.131);
      roof(x,b+h*(.42+.29*level),z,w*.84,w*.72,level===2?2.53:1.36,rot(),0x618084);
      for(const s of [-1,1])for(const f of [-1,1])a.line([x+s*w*.39,b+h*(.29*level+.041),z+f*w*.39],[x+s*w*.39,b+h*(.29*level+.42),z+f*w*.39],.19,0x6e3024);
    }
  }
  return {structures,flues,jar,lamp};
}

