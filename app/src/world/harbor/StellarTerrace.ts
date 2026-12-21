import * as T from 'three';
import type {Collider} from '../../types';
import type {WorldBuilder} from '../WorldBuilder';
import {rot,seedGenerator,texture,up,type XYZ} from '../CanonAtelier';

/** Original, walkable mountain quarter for the four stops of the short trial.
 * No story, cast, rewards, camera controls, or changes to the shared terrain.
 * All exposed marks are WORLD positions. Local -Z is downhill, towards town. */
export interface StellarTerrace {
  readonly root:T.Group;
  readonly spawn:T.Vector3;
  readonly anchors:Record<'threshold'|'pavilion'|'terrace'|'bridge',T.Vector3>;
  readonly placements:Record<'neighbor'|'trader'|'envoy',T.Vector3>;
  readonly props:Record<'tablet'|'tea'|'book'|'lantern',T.Vector3>;
  readonly colliders:Collider[];
  readonly floors:Collider[];
  update(time:number):void;
  dispose():void;
}
type Host=Pick<WorldBuilder,'ground'|'terrain'|'colliders'|'registerFloor'>;
type Tint=number|T.Color;
type Batch={name:string;g:T.BufferGeometry;m:T.Material;matrices:T.Matrix4[];colors:T.Color[];shadow:boolean};
const {sin,cos,PI,abs,ceil,max,min}=Math;
const elm=0x75442f, ebony=0x3a2422, lacquer=0x9f3b26, pine=0x215152, gold=0xe2af69;
const charcoal=0x35404b, jade=0x477c79, grey=0x859198, lime=0xc7c4ac, shell=0xe7dcc0;
const identity=new T.Quaternion(),vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const decks={cabin:2.92,pavilion:2.12,court:1,bridge:1.48,upper:4.2};

function boardMap(){
  return texture(512,96,c=>{
    const r=seedGenerator(9738);
    c.fillStyle='#ffe9ce';c.fillRect(0,0,512,96);
    const knot=r(100,412),ky=r(17,79);
    for(let j=0;j<340;j++){
      const start=r(-180,490),end=start+r(15,320),h=r(0,96),amp=r(.6,1.6);
      c.beginPath();
      for(let x=start;x<=end;x+=4){
        const d=((x-knot)/50)**2+((h-ky)/11)**2;
        c.lineTo(x,h+Math.sign(h-ky)*6.3*Math.exp(-d)+amp*sin(h+x*.034));
      }
      c.strokeStyle=j%4?'rgba(58,35,29,.12)':'rgba(255,255,231,.5)';c.lineWidth=r(.3,1.6);c.stroke();
    }
    for(let j=1;j<5;j++){c.beginPath();c.ellipse(knot,ky,j*4.6,j*1.14,.03,0,PI*2);c.stroke()}
    const g=c.createLinearGradient(0,0,0,96);
    for(const [h,s] of [[0,'#402622'],[.016,'#fff4de'],[.058,'#fff2df00'],[.91,'#21131500'],[1,'#6f4c3d']] as const)g.addColorStop(h,s);
    c.fillStyle=g;c.fillRect(0,0,512,96);
  });
}
function tileMap(){
  return texture(288,160,c=>{
    const r=seedGenerator(18732);
    c.fillStyle='#f1f0e6';c.fillRect(0,0,288,160);
    for(let j=0;j<3500;j++){
      c.fillStyle=j%3?'rgba(40,59,68,.085)':'rgba(255,254,235,.42)';
      const s=j<180?r(1.5,11):r(.14,1.9);
      c.beginPath();c.ellipse(r(0,288),r(0,160),s*1.38,s*.66,r(-.6,.6),0,PI*2);c.fill();
    }
    ['#575f65','#93948d','#fff9e7'].forEach((t,j)=>{c.strokeStyle=t;c.strokeRect(j+.5,j+.5,287-j*2,159-j*2)});
    for(let k=0;k<19;k++){
      const x=r(0,288),y=r()<.5?0:160;
      c.fillStyle='rgba(49,58,63,.42)';c.beginPath();c.moveTo(x,y);c.lineTo(x+r(-5,5),y+(y?-1:1)*r(1,6));c.lineTo(x+r(2,10),y);c.fill();
    }
  });
}
/** Individual branch sprays, not opaque spheres. A forked silhouette is
 * drawn once, then instanced at differing angles above the stem network. */
function sprayMap(){
  return texture(256,176,c=>{
    const r=seedGenerator(21256);
    function sprig(x:number,y:number,a:number,len:number,order:number){
      const u=x+cos(a)*len,v=y+sin(a)*len;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+u)*.5,y-.22*len,u,v);
      c.lineWidth=.85+order*.36;c.strokeStyle='#60473a';c.stroke();
      if(order>0){
        for(let i=0;i<4;i++){
          const f=.26+.225*i;
          sprig(x+(u-x)*f,y+(v-y)*f,a+r(-1.15,1.15),len*r(.44,.66),order-1);
        }
      }else for(let n=0;n<9;n++){
        const px=u+r(-15,15),py=v+r(-15,14),angle=r(-PI,PI),size=r(4.5,12);
        const light=Math.floor(r(142,256));c.fillStyle='rgb('+light+','+light+','+light+')';
        c.beginPath();
        for(let i=0;i<10;i++){
          const rad=i%2?size*.42:size,t=angle+PI*i/5;
          c.lineTo(px+rad*cos(t),py+rad*.77*sin(t));
        }c.closePath();c.fill();
      }
    }
    for(let i=0;i<5;i++)sprig(125,136,-2.72+.565*i,51,3);
  });
}
/** Amber window paper with a cast bamboo shadow. The inner and outer
 * faces get grain in the same UV space, not glowing opaque rectangles. */
function screenPaper(){
  return texture(512,384,c=>{
    const r=seedGenerator(9301);
    const g=c.createRadialGradient(211,148,27,235,172,295);
    for(const [s,col] of [[0,'#fffdf9'],[.42,'#f8e6ce'],[.8,'#cea999'],[1,'#985d4c']] as const)g.addColorStop(s,col);
    c.fillStyle=g;c.fillRect(0,0,512,384);
    for(let i=0;i<1800;i++){
      c.fillStyle=i%3?'rgba(129,87,48,.089)':'rgba(255,251,207,.368)';
      c.fillRect(r(0,512),r(0,384),r(1,8),r(.31,1));
    }
    c.fillStyle=c.strokeStyle='rgba(85,40,12,.23)';
    for(let n=0;n<2;n++){
      const u=n?1:-1;
      for(let j=0;j<6;j++){
        let x=n?0:512,y=r(68,268);
        c.lineWidth=r(1.3,3.9);c.beginPath();c.moveTo(x,y);
        const dx=u*r(50,227),dy=r(-131,36);
        c.quadraticCurveTo(x+dx*.3,y-12,x+dx,y+dy);c.stroke();
        x+=dx;y+=dy;
        for(let k=0;k<11;k++){
          const angle=r(-1.88,1.88),L=r(21,74);
          c.save();c.translate(x+r(-11,11),y+r(-9,9));c.rotate(angle);
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(L*.4*u,-8,L*u,3);
          c.quadraticCurveTo(L*.49*u,-.3,0,0);c.fill();c.restore();
        }
      }
    }
  });
}
function shadeMap(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,.69)');g.addColorStop(.34,'rgba(255,255,255,.53)');
    g.addColorStop(.64,'rgba(255,255,255,.17)');g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
function silkMap(){
  return texture(160,192,c=>{
    const g=c.createLinearGradient(0,0,0,192);
    for(const [s,col] of [[0,'#af3615'],[.24,'#f6742d'],[.52,'#ffe5a5'],[.81,'#ff7634'],[1,'#b71d0a']] as const)g.addColorStop(s,col);
    c.fillStyle=g;c.fillRect(0,0,160,192);
    c.fillStyle='rgba(108,20,8,.29)';
    for(let i=0;i<20;i++)c.fillRect(0,i*9.6,160,.95);
    for(let i=0;i<12;i++)c.fillRect(i*160/12,0,1.2,192);
    for(const y of [39,150]){c.fillStyle='#932f12';c.fillRect(0,y,160,4);c.fillStyle='#ffbc62';c.fillRect(0,y+1,160,1.5)}
  });
}

class Quarter {
  readonly root=new T.Group();
  readonly colliders:Collider[]=[];
  readonly floors:Collider[]=[];
  readonly r=seedGenerator(75683);
  readonly work=new Map<string,Batch>();
  readonly boxGeo=new T.BoxGeometry();
  readonly postGeo=new T.CylinderGeometry(.955,1,1,12);
  readonly branchGeo=new T.CylinderGeometry(.52,1,1,7);
  readonly sparGeo=new T.CylinderGeometry(.985,1,1,6,1,true);
  readonly cap=new T.SphereGeometry(1,12,8);
  readonly planes=new T.PlaneGeometry();
  readonly crag=new T.DodecahedronGeometry(1,0);
  readonly lid=new T.CylinderGeometry(.86,1,1,24);
  readonly stone=new T.MeshLambertMaterial({map:tileMap()});
  readonly board=new T.MeshLambertMaterial({map:boardMap()});
  readonly flat=new T.MeshLambertMaterial();
  readonly foliage=new T.MeshLambertMaterial({map:sprayMap(),side:T.DoubleSide,alphaTest:.42,emissive:0x290904});
  readonly glow=new T.MeshBasicMaterial({toneMapped:false});
  readonly paper=new T.MeshBasicMaterial({map:silkMap(),toneMapped:false});
  readonly panes=new T.MeshBasicMaterial({map:screenPaper(),toneMapped:false});
  readonly shade=new T.MeshBasicMaterial({map:shadeMap(),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  readonly veil=new T.MeshLambertMaterial({side:T.DoubleSide});
  readonly tint=new T.Color(1.52,1.05,.72);
  readonly panel=new T.Color(.687,.378,.143);
  readonly ink=new T.Color(.23,1.32,.97);
  readonly origin:T.Vector3;
  readonly unindex:Array<()=>void>=[];
  readonly motions:Array<(time:number)=>void>=[];
  readonly packed:number[]=[];
  readonly shades:number[]=[];
  readonly roofIndices:number[]=[];
  closed=false;

  constructor(readonly world:Host,base:T.Vector3){
    this.origin=base.clone();
    // The cabin and pavilion are two short flights higher than the shops.
    // Measure the actual bench before registering any raised surfaces.
    for(let z=-33;z<=7;z++)for(let x=-5;x<=9;x++)
      this.origin.y=max(this.origin.y,world.ground(base.x+x,base.z+z));
    this.root.position.copy(this.origin);this.root.name='山庭 · 木廊、听风亭、坊街与石桥';
  }
  point(x:number,y:number,z:number){return vec(x,y,z).add(this.origin)}
  localGround(x:number,z:number){return this.world.terrain(x+this.origin.x,z+this.origin.z)-this.origin.y}
  stamp(name:string,g:T.BufferGeometry,m:T.Material,c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,q=identity,shadow=true){
    const key=g.id+'|'+m.id+'|'+Number(shadow);
    let b=this.work.get(key);
    if(!b)this.work.set(key,b={name,g,m,matrices:[],colors:[],shadow});
    b.matrices.push(new T.Matrix4().compose(vec(x,y,z),q,vec(w,h,d)));
    b.colors.push(c instanceof T.Color?c:new T.Color(c));
  }
  box(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material=this.flat,q=identity,shadow=true){
    this.stamp(m===this.board?'木理 · 柱间梁枋':m===this.stone?'细缝 · 青砖':'廊架 · 镶边',this.boxGeo,m,c,x,y,z,w,h,d,q,shadow);
  }
  bar(a:XYZ,b:XYZ,r:number,c:Tint,taper=false,shadow=true){
    const dir=vec(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=dir.length();
    if(l<.0001)return;
    this.stamp(taper?'枝干':'细作 · 栏檐',taper?this.branchGeo:this.sparGeo,this.flat,c,
      (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,l,r,new T.Quaternion().setFromUnitVectors(up,dir.divideScalar(l)),shadow);
  }
  post(x:number,y:number,z:number,r:number,h:number,c:Tint,g=this.postGeo){
    this.stamp('柱身与器皿',g,this.flat,c,x,y,z,r,h,r);
  }
  solid(x:number,z:number,w:number,d:number,bottom:number,top:number,walk=false){
    const box=new T.Box3(this.point(x-w/2,bottom,z-d/2),this.point(x+w/2,top,z+d/2));
    const c={box,climbable:false};this.colliders.push(c);if(walk)this.floors.push(c);
  }
  /** Local contact under furniture, clear even when the mountain blocks
   * the sun. Every impression shares one draw call and one small texture. */
  contact(x:number,y:number,z:number,w:number,d=w){
    this.stamp('灯影 · 足下',this.planes,this.shade,0x130e1b,x,y+.005,z,w,d,1,rot(0,-PI/2),false);
  }
  lampPool(x:number,y:number,z:number,watts:number){
    const light=new T.PointLight(0xffc68a,watts,6.3,2);
    light.position.set(x,y,z);light.name='檐下 · 灯池';this.root.add(light);
    this.motions.push(t=>{light.intensity=watts*(1+.025*sin(2.32*t+x)+.013*cos(4.14*t+z))});
  }
  /** A separate bed and wear surface leave a narrow mortar line. The proxy
   * reaches the actual skin, not the bedding underneath it. */
  deck(x:number,start:number,end:number,w:number,y:number,wood=false,base=-.22){
    const d=start-end,z=(start+end)*.5;
    this.solid(x,z,w,d+.002,base,y,true);
    this.box(wood?ebony:0x576367,x,(y+base-.095)/2,z,w,y-base-.095,d,wood?this.board:this.stone);
    const n=ceil(d/(wood?.253:.69)),m=wood?1:ceil(w/1.34);
    const h=d/n;
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const tint=new T.Color(wood?(i%8===0?0xab7952:0xb07d56):lime).multiplyScalar(this.r(.76,1.08));
      this.box(tint,x-w/2+w/m*(j+.5),y-.05,start-(i+.5)*h,w/m-.008,.10,h-.007,wood?this.board:this.stone);
    }
  }
  /** max tread change .16 m; guards and steps each get their own proxy.
   * Use a tiny xz overlap only on the collision slabs (never on the faces). */
  steps(x:number,z:number,w:number,y:number,n:number,sign:1|-1,landing=false){
    const dy=sign*.16;
    for(let i=0;i<n;i++){
      const a=z-(i+.5)*.4,h=y+(i+1)*dy;
      this.solid(x,a,w,.402,-.22,h,true);
      this.box(grey,x,(h-.38)*.5,a,w,h+.06,.4,this.stone);
      const cuts=landing?4:2;
      for(let j=0;j<cuts;j++)this.box(j%2?0xd4c9af:lime,x+w*((j+.5)/cuts-.5),h-.08,a,w/cuts-.008,.16,.4,this.stone);
      for(const side of [-1,1]){
        const xx=x+side*(w*.5-.127);
        this.box(grey,xx,h+.07,a,.256,.162,.397,this.stone);
        this.box(shell,xx,h+.144,a,.267,.042,.406);
      }
    }
    for(const side of [-1,1]){
      const xx=x+side*(w*.5-.12),a=z-.2,b=z-(n-.5)*.4;
      this.solid(xx,z-.2*n,.259,.4*n,min(y,y+n*dy),max(y,y+n*dy)+.92);
      for(const h of [.39,.84])this.bar([xx,y+dy+h,a],[xx,y+n*dy+h,b],.056,landing?lime:elm);
      for(const j of [0,n-1]){
        const h=y+(j+1)*dy;
        this.box(lime,xx,h+.53,z-(j+.5)*.4,.232,.816,.232,this.stone);
        this.box(gold,xx,h+.974,z-(j+.5)*.4,.282,.079,.282);
      }
    }
  }
  rail(x:number,y:number,z:number,length:number,alongZ=true,marble=false){
    const dx=alongZ?0:1,dz=1-dx,n=ceil(length/(marble?1.6:2.06));
    this.solid(x,z,alongZ?.24:length,alongZ?length:.24,y,y+.98);
    const post=marble?lime:elm,cap=marble?0xe5dbc0:pine;
    const rail=(u:number,h:number,w:number,t:number,c:Tint)=>{
      this.box(c,x+dx*u,y+h,z+dz*u,alongZ?t:w,t,alongZ?w:t,marble?this.stone:this.flat);
    };
    rail(0,.146,length,.17,post);rail(0,.8,length,.103,cap);rail(0,.91,length,.114,marble?shell:elm);
    for(let i=0;i<=n;i++){
      const u=length*(i/n-.5),a=x+dx*u,b=z+dz*u;
      this.box(post,a,y+.51,b,.178,1.02,.178,marble?this.stone:this.board);
      this.box(cap,a,y+.995,b,.251,.098,.251);
      this.post(a,y+1.092,b,.095,.11,marble?grey:gold,this.branchGeo);
      if(i===n)break;
      const mid=u+.5*length/n,left=u+.09,right=u+length/n-.09;
      if(marble){
        this.box(0x97a6ab,x+dx*mid,y+.49,z+dz*mid,alongZ?.102:right-left,.472,alongZ?right-left:.102,this.stone);
        for(const s of [-1,1]){
          const ax=x+dx*mid+dz*s*.055,bz=z+dz*mid+dx*s*.055;
          this.box(lime,ax,y+.49,bz,.25,.25,.033,this.flat,rot(alongZ?PI/2:0,0,.7854));
          this.box(jade,ax+dz*s*.018,y+.49,bz+dx*s*.018,.179,.179,.036,this.flat,rot(alongZ?PI/2:0,0,.7854));
        }
      }else{
        for(let j=1;j<=4;j++){
          const r=left+(right-left)*j/5;
          this.box(elm,x+dx*r,y+.483,z+dz*r,.062,.542,.062);
        }
        rail(mid,.582,length/n-.1,.047,elm);
      }
    }
  }
  lamp(x:number,y:number,z:number,s=1,drop=.44){
    this.bar([x,y+.28*s,z],[x,y+.28*s+drop,z],.016,ebony);
    this.stamp('绢灯 · 蜜色',this.cap,this.paper,this.tint,x,y,z,.194*s,.286*s,.194*s,identity,false);
    for(const sign of [-1,1]){
      this.post(x,y+.26*s*sign,z,.114*s,.052*s,ebony);
      this.post(x,y+.23*s*sign,z,.138*s,.023*s,gold);
    }
    this.bar([x,y-.29*s,z],[x,y-.493*s,z],.019*s,lacquer,false,false);
    this.post(x,y-.522*s,z,.043*s,.184*s,lacquer,this.branchGeo);
  }
  column(x:number,y:number,z:number,h:number,s=1){
    this.contact(x,y,z,1.53*s);
    this.solid(x,z,.393*s,.393*s,y,y+h);
    this.box(grey,x,y+.16,z,.482*s,.32,.482*s,this.stone);
    this.post(x,y+.343,z,.229*s,.148,0xb6b5a2);
    this.post(x,y+(h+.18)/2,z,.152*s,h-.46,lacquer);
    for(const a of [.45,.512,h-.74,h-.6])this.post(x,y+a,z,.172*s,.039,gold);
    for(let i=0;i<4;i++){
      const w=s*(.44+i*.256),a=y+h-.523+i*.141;
      this.box(i%2?elm:pine,x,a,z,w,.14,.294*s);
      this.box(i%2?pine:elm,x,a+.016,z,.299*s,.148,w);
    }
  }
  /** Concave tiled hips. The same position function is used for the surface,
   * raised roll tiles, gold drip line and curled corner rafters. */
  roof(x:number,y:number,z:number,w:number,d:number,rise:number,kind:'tower'|'hall'|'pavilion'='hall'){
    const detail=kind!=='tower',ridge=kind==='pavilion'?.018:w*.265;
    const a=w/2,b=d/2,lip=kind==='pavilion'?.69:kind==='hall'?.41:.28;
    const top=(side:number,u:number,v:number):XYZ=>{
      const t=u*2-1,j=side%2===1,s=side<2?-1:1;
      const width=ridge+(a-ridge)*v;
      const X=j?width*s:t*width,Z=j?t*b*v:b*v*s;
      return [x+X,y+rise*(1-v)**2.03+lip*(Math.abs(t)**4)*v**1.85,z+Z];
    };
    const lines=detail?7:4;
    const tint=new T.Color(),glaze=new T.Color(kind==='pavilion'?0x31656a:kind==='tower'?0x476371:0x364a54);
    for(let side=0;side<4;side++){
      const n=ceil((side%2?d:w)/(detail?.253:.51));
      for(let i=0;i<n;i++){
        const k=this.packed.length/3,shade=this.r(.83,1.13);
        for(let j=0;j<=lines;j++){
          const v=j/lines;
          for(let u=0;u<=2;u++){
            const p=top(side,(i+.5*u)/n,v);
            if(u===1)p[1]-=.042*v;
            this.packed.push(...p);
            tint.copy(glaze).multiplyScalar(shade*(u===1?.76:1.17)*(.82+.23*v));
            this.shades.push(tint.r,tint.g,tint.b);
            if(j&&u){
              const t=k+j*3+u;
              if(side===0||side===3)this.roofIndices.push(t-4,t-1,t,t-4,t,t-3);
              else this.roofIndices.push(t-4,t,t-1,t-4,t-3,t);
            }
          }
        }
        const p=top(side,i/n,1),q=top(side,(i+1)/n,1);
        this.bar(p,q,.086,charcoal);
        if(detail){
          p[1]-=.073;q[1]-=.073;this.bar(p,q,.045,elm);
          p[1]-=.042;q[1]-=.042;this.bar(p,q,.021,gold,false,false);
          const s=side<2?-1:1;
          this.stamp('瓦当 · 半月',this.postGeo,this.flat,0x506a6d,
            p[0]+(side%2?s*.045:0),p[1]+.114,p[2]+(side%2?0:s*.045),.065,.12,.065,rot(0,side%2?0:PI/2,side%2?PI/2:0));
          if(i%2===0){
            const start=top(side,i/n,.63);
            this.bar([start[0],start[1]-.11,start[2]],p,.054,elm,false,false);
          }
        }
      }
      if(side%2===0)for(const end of [0,1]){
        for(let j=0;j<lines;j++){
          const p=top(side,end,j/lines),q=top(side,end,(j+1)/lines);
          p[1]+=.04;q[1]+=.04;this.bar(p,q,.099,0x28444a);
          p[1]+=.087;q[1]+=.087;this.bar(p,q,.026,gold,false,false);
        }
        const p=top(side,end,1);
        this.bar(p,[p[0]+(end?1:-1)*.233,p[1]+.279,p[2]+(side===0?-1:1)*.172],.078,0x425b5b,true);
      }
    }
    if(kind!=='pavilion'){
      this.box(charcoal,x,y+rise+.077,z,2*ridge+.24,.234,.278);
      this.box(gold,x,y+rise+.188,z,2*ridge+.27,.035,.16);
      for(const s of [-1,1])this.bar([x+ridge*s,y+rise,z],[x+(ridge+.34)*s,y+rise+.46,z],.157,jade,true);
    }else{
      this.post(x,y+rise+.053,z,.357,.224,gold,this.lid);
      this.stamp('宝顶 · 青瓷',this.cap,this.flat,jade,x,y+rise+.34,z,.26,.275,.26);
      this.post(x,y+rise+.68,z,.091,.4,gold,this.branchGeo);
    }
  }
  screen(x:number,y:number,z:number,w:number,h:number,side=false,lit=false){
    const panel=(u:number,v:number,width:number,height:number,depth:number,c:Tint,m:T.Material=this.flat)=>{
      this.box(c,x+(side?0:u),y+v,z+(side?u:0),side?depth:width,height,side?width:depth,m);
    };
    panel(0,h*.5,w,h,.044,lit?this.panel:0x8e6443,lit?this.panes:this.board);
    panel(0,.35,w,.7,.109,elm,this.board);
    for(const v of [.1,.68,.86,h-.4,h-.09])panel(0,v,w,.083,.137,ebony);
    const count=ceil(w/.273);
    for(let i=0;i<=count;i++){
      const a=w*(i/count-.5);
      panel(a,h*.5,i%4?.037:.076,h,.113,ebony);
      if(i%2)for(const v of [1.04,h-.58])panel(a,v,2*w/count,.035,.082,pine);
    }
  }
  cabin(){
    const y=decks.cabin;
    this.deck(0,6.4,-2.6,7.2,y,true);
    this.roof(0,y+3.86,2.94,8.65,8.65,1.65);
    this.box(elm,0,y+3.535,3.15,7.31,.185,6.71,this.board);
    this.solid(0,3.15,7.33,6.9,y+3.41,y+3.73);
    this.solid(0,6.24,7.23,.244,y,y+3.55);
    this.screen(0,y,6.24,7.16,3.51);
    for(const s of [-1,1]){
      for(const z of [.04,3.22,6.21]){
        this.column(s*3.28,y,z,3.77);
        this.box(elm,0,y+3.35,z,7.46,.294,.287,this.board);
        this.box(pine,0,y+3.19,z,7.13,.066,.345);
      }
      this.screen(s*3.43,y,3.13,6.16,3.49,true,true);
      this.solid(s*3.43,3.13,.152,6.24,y,y+3.46);
      this.screen(s*2.68,y,0,1.37,3.42,false,true);
      this.solid(s*2.68,0,1.37,.182,y,y+3.46);
      this.box(ebony,s*1.95,y+1.64,0,.179,3.28,.215,this.board);
      this.box(gold,s*1.896,y+1.64,.088,.033,3.28,.066);
      this.lamp(s*1.607,y+2.49,.12,.84,.535);
      this.rail(3.41*s,y,-1.29,2.47);
      this.rail(2.895*s,y,-2.465,1.05,false);
      this.box(ebony,s*3.32,y+3.36,3.17,.273,.245,6.76);
    }
    this.solid(0,0,4.12,.35,y+3.13,y+3.7);
    this.box(0x262021,0,y+.013,0,3.84,.025,.17);
    this.box(gold,0,y+.027,0,3.8,.011,.026);
    // Slate writing desk, loose papers and a translucent-looking jade message.
    const x=-1.44,z=-.765;
    this.lampPool(-1.426,y+2.249,.51,9.8);
    this.contact(x,y,z,2.45,1.51);
    this.solid(x,z,1.1,.616,y,y+.812);
    for(const s of [-1,1])this.box(elm,x+s*.387,y+.376,z,.119,.747,.483,this.board);
    this.box(pine,x,y+.744,z,1.12,.138,.645,this.board);
    this.box(gold,x,y+.76,z,1.132,.025,.666);
    this.box(shell,x-.237,y+.827,z,.386,.025,.404,this.flat,rot(.21));
    for(let i=0;i<5;i++)this.box(charcoal,x-.23+.038*i,y+.841,z,.009,.002,.142+i*.023,this.flat,rot(.21));
    this.box(jade,x+.21,y+.854,z,.326,.085,.216,this.flat,rot(-.332));
    this.box(this.ink,x+.21,y+.899,z,.276,.008,.176,this.glow,rot(-.332),false);
    this.box(0x324853,x+.21,y+.905,z,.089,.006,.09,this.flat,rot(.453));
    this.steps(0,-2.6,4.8,y,5,-1);
  }
  pavilion(){
    const x=.46,y=decks.pavilion,z=-9.4;
    this.deck(x,-4.6,-13.2,7.38,y);
    const h=3.68;
    this.roof(x,y+h,z,8.38,7.15,2.36,'pavilion');
    this.solid(x,z,6.77,5.93,y+3.39,y+4);
    for(const side of [-1,1]){
      this.rail(x+side*3.538,y,-8.905,8.26);
      this.box(elm,x,y+h-.24,z+side*2.59,6.61,.232,.285,this.board);
      this.box(pine,x,y+h-.387,z+side*2.59,6.23,.105,.282);
      this.box(gold,x,y+h-.334,z+side*2.59,6.39,.027,.311);
      this.box(elm,x+side*2.82,y+h-.239,z,.275,.226,6.055,this.board);
      for(const s of [-1,1]){
        const X=x+s*2.82,Z=z+side*2.59;
        this.column(X,y,Z,h+.14);
        this.bar([X,y+2.61,Z],[X-s*.981,y+3.411,Z],.081,elm);
        this.bar([X,y+2.61,Z],[X,y+3.411,Z-side*.894],.081,elm);
        this.lamp(x+s*2.14,y+2.634,Z,.81,.417);
      }
    }
    this.rail(-2.39,y,-13.07,1.369,false);
    this.rail(3.26,y,-4.74,1.491,false);
    // Round table with a small brass kettle, its bent handle and two tea cups.
    const a=1.66,b=-9.46;
    this.lampPool(1.78,y+2.62,-8.43,10.45);
    this.contact(a,y,b,2.12);
    this.solid(a,b,1.13,1.13,y,y+.807);
    this.post(a,y+.09,b,.386,.181,grey,this.lid);
    this.post(a,y+.361,b,.204,.604,pine);
    this.post(a,y+.677,b,.512,.089,gold,this.lid);
    this.post(a,y+.757,b,.632,.11,elm,this.lid);
    this.post(a,y+.816,b,.593,.012,gold,this.lid);
    this.post(a,y+.829,b,.563,.015,pine,this.lid);
    const y0=y+.842;
    this.stamp('茶水 · 金壶',this.cap,this.flat,0xffbd57,a,y0+.108,b,.165,.132,.165);
    this.post(a,y0+.218,b,.116,.052,gold,this.lid);
    this.post(a,y0+.262,b,.031,.057,ebony);
    const handle=(t:number):XYZ=>[a+.158*cos(t),y0+.157+.227*sin(t),b];
    for(let i=0;i<12;i++)this.bar(handle(i*PI/12),handle((i+1)*PI/12),.016,0xaa6f36);
    this.bar([a,y0+.11,b+.09],[a-.024,y0+.21,b+.237],.047,gold,true);
    for(const s of [-1,1]){
      this.post(a-.176,y0+.009,b+s*.294,.108,.021,shell,this.lid);
      this.post(a-.176,y0+.057,b+s*.294,.067,.078,0xf4e5c8);
      this.post(a-.176,y0+.098,b+s*.294,.052,.006,0x773513);
    }
    this.steps(1.145,-13.2,5.65,y,7,-1);
  }
  /** Inward facing two-storey workshops. A bolt of patterned cloth and a
   * shade project below the balcony; the counter sits off the travel line. */
  shop(x:number,y:number,z:number,s:number){
    const center=x+s*2.42,green=s===1,cloth=green?0x8f3829:0x1f646b;
    this.box(0xc9af86,center,y+3.06,z,4.77,6.12,7.4,this.stone);
    this.solid(center,z,4.85,7.45,y,y+6.48);
    this.roof(center,y+6.19,z,6.72,8.64,1.7);
    this.roof(center,y+3.42,z,6.98,8.28,.8,'tower');
    this.screen(x-.076*s,y,z,7.264,3.22,true,true);
    this.screen(x-.076*s,y+3.65,z,7.264,2.41,true,true);
    for(const v of [-3.47,-1.49,1.49,3.47]){
      this.column(x-.33*s,y,z+v,3.33,.81);
      this.post(x-.18*s,y+4.94,z+v,.094,2.35,elm);
    }
    this.box(ebony,x-s*.242,y+3.176,z,.54,.228,7.79);
    this.box(0x481f1d,x-s*.27,y+5.837,z,.4,.235,7.82);
    this.box(0x7d4e35,x-s*.489,y+3.719,z,.766,.197,7.653);
    for(let n=-11;n<=11;n++)this.box(pine,x-s*.839,y+4.099,z+n*.297,.09,.705,.081);
    this.box(ebony,x-s*.839,y+4.435,z,.146,.112,7.226);
    for(const side of [-1,1]){
      this.lamp(x-s*.932,y+2.43,z+side*3.12,1.13,.469);
      this.box(cloth,x-s*.829,y+2.145,z+side*2.313,.052,1.91,.536);
      for(const v of [-1,1]){
        this.box(gold,x-s*.863,y+2.14+v*.843,z+side*2.313,.022,.047,.537);
        this.box(gold,x-s*.862,y+2.145,z+side*2.313+v*.18,.024,1.66,.019);
      }
      this.box(gold,x-s*.859,y+2.145,z+side*2.313,.039,.208,.208,this.flat,rot(0,PI*.25));
    }
    // Short cloth awning. Dark woven edging meets a scalloped valance.
    for(let i=0;i<9;i++){
      const Z=z+(i-4)*.369,c=i%2?shell:cloth;
      this.box(c,x-s*1.194,y+2.74,Z,1.95,.052,.371,this.flat,rot(0,0,s*.246));
      const low=.213+sin(i*1.132)*.031;
      this.box(c,x-s*2.121,y+2.51-low*.5,Z,.054,low,.369);
      this.box(gold,x-s*2.121,y+2.56-low,Z,.064,.024,.37);
    }
    this.bar([x-s*2.131,y+2.474,z-1.72],[x-s*2.131,y+2.474,z+1.72],.039,elm);
    for(const side of [-1,1])this.bar([x-s*.339,y+1.87,z+side*1.46],[x-s*2.13,y+2.463,z+side*1.463],.044,elm);
    const a=x-s*1.46;
    this.contact(a,y,z,2.33,5.92);
    if(!green)this.lampPool(a+.375,y+2.094,z+.57,4.75);
    this.solid(a,z,1.07,3.485,y,y+.964);
    this.box(0x64402a,a,y+.45,z,.976,.9,3.294,this.board);
    this.box(ebony,a,y+.865,z,1.088,.181,3.476,this.board);
    this.box(gold,a,y+.804,z,1.101,.026,3.498);
    for(let j=-2;j<=2;j++){
      this.box(cloth,a-s*.49,y+.445,z+j*.62,.051,.586,.586);
      this.box(gold,a-s*.52,y+.445,z+j*.62,.022,.046,.179);
    }
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const k=a+s*(j*.229-.23),l=z+side*(.766+j*.229),h=.216+.168*(j%2);
      this.post(k,y+.961+h/2,l,.119,h,[jade,elm,grey][j]);
      this.post(k,y+.97+h,l,.085,.083,gold);
      this.post(k,y+1.029+h,l,.064,.049,ebony);
    }
    if(!green){
      for(const side of [-1,1]){
        const q=rot(0,-side*.076);
        this.box(shell,a,y+.988,z+side*.168,.412,.062,.327,this.flat,q);
        for(let j=0;j<4;j++)this.box(charcoal,a+.031,y+1.022+(j-1.5)*.0035,z+side*(.088+j*.042),.242,.006,.009,this.flat,q);
      }
      this.post(a-.025,y+.978,z-.528,.12,.04,gold);
      this.post(a-.025,y+1.001,z-.528,.097,.017,0x318c76);
    }
  }
  skyline(x:number,base:number,z:number,w:number,tier:number){
    let y=base;
    for(let i=0;i<tier;i++){
      const len=w*(1-.068*i),h=i===0?4.35:2.53;
      this.box(i%2?0xbba489:0x959696,x,y+h/2,z,len*.77,h,len*.69,this.stone);
      for(const s of [-1,1]){
        this.box(ebony,x,y+h*.629,z+s*len*.351,len*.766,h*.391,.128);
        for(let j=-2;j<=2;j++){
          this.box(this.panel,x+j*len*.146,y+h*.631,z+s*len*.366,len*.116,h*.247,.055,this.glow,identity,false);
          this.box(ebony,x+j*len*.146,y+h*.631,z+s*len*.37,.073,h*.279,.105);
        }
        for(const u of [-1,1])this.post(x+s*len*.37,y+h*.5,z+u*len*.351,.124,h,elm);
      }
      y+=h;this.roof(x,y,z,len*1.12,len,1.42,'tower');
    }
    if(tier>2){
      this.post(x,y+2.14,z,.103,1.82,elm);
      for(let i=0;i<5;i++)this.post(x,y+1.62+.239*i,z,.391-.049*i,.104,gold,this.lid);
    }
  }
  town(){
    const {court:y,bridge:b,upper:u}=decks;
    this.deck(2.8,-16,-24.4,19.78,y);
    this.shop(-2.04,y,-19.865,-1);
    this.shop(7.52,y,-19.865,1);
    // Lift the stone span clear of the market and keep the two views distinct.
    this.steps(2.85,-24.4,5.65,y,3,1);
    this.deck(2.85,-25.6,-33.5,5.65,b,false,b-.494);
    for(const s of [-1,1]){
      const x=2.85+2.655*s;
      this.rail(x,b,-29.55,7.78,true,true);
      this.rail(2.85+4.241*s,y,-24.26,2.78,false,true);
      this.box(grey,x,b-.317,-29.55,.41,.359,7.98,this.stone);
      this.box(lime,x,b-.118,-29.55,.482,.154,7.98);
      for(const z of [-25.94,-33.14]){
        const a=this.localGround(x,z),h=b-a;
        this.box(grey,x,a+h*.5-.124,z,.738,h+.29,.747,this.stone);
        this.box(charcoal,x,b+.087,z,.653,.221,.639);
        this.box(grey,x,b+.702,z,.391,1.264,.379,this.stone);
        this.box(lime,x,b+1.317,z,.518,.127,.514);
        this.contact(x,b,z,1.47);
        this.box(0xffca80,x,b+1.59,z,.339,.424,.344,this.panes,identity,false);
        for(const dx of [-.161,.161])for(const dz of [-.161,.161])
          this.box(ebony,x+dx,b+1.59,z+dz,.052,.421,.052);
        this.box(charcoal,x,b+1.831,z,.596,.123,.59);
        this.box(gold,x,b+1.803,z,.62,.024,.612);
        this.box(this.tint,x,b+1.75,z,.376,.041,.375,this.glow,identity,false);
        this.post(x,b+1.966,z,.206,.168,gold,this.branchGeo);
        this.solid(x,z,.623,.613,a-.1,b+2.04);
      }
      // Keystone curve is visible when approaching the bridge from the flank.
      let last:XYZ=[x,b-.483,-29.55];
      for(const dir of [-1,1]){
        last=[x,b-.483,-29.55];
        for(let j=1;j<=16;j++){
          const t=j/16,z=-29.55+dir*t*3.615,h=b-.483-1.91*t*t;
          this.bar(last,[x,h,z],.143,lime);
          this.box(grey,x,h+(b-h-.393)/2,z,.222,b-h-.393,.245,this.stone);
          last=[x,h,z];
        }
      }
    }
    this.deck(2.85,-33.5,-35.1,16.5,b,false,-6);
    // Two real, independent flights with a carved stone spine between them.
    for(const s of [-1,1]){
      this.steps(2.85+s*3.393,-35.1,5.59,b,17,1,true);
      this.rail(2.85+s*5.258,b,-33.64,4.779,false,true);
      this.solid(2.85+s*7.132,-38.5,1.932,6.8,-8,u+.32);
      this.box(grey,2.85+s*7.132,(u-7.68)/2,-38.5,1.932,u+8.32,6.8,this.stone);
    }
    const slope=Math.atan2(.16,.4),length=Math.hypot(6.8,2.72),mid=b+1.44;
    this.box(jade,2.85,mid+.37,-38.5,1.196,.137,length,this.flat,rot(0,slope));
    for(const s of [-1,1])this.box(gold,2.85+s*.5,mid+.448,-38.5,.036,.026,length,this.flat,rot(0,slope));
    for(let j=0;j<17;j++){
      const a=b+(j+1)*.16,z=-35.3-.4*j;
      this.box(0x748085,2.85,(a-7.768)/2,z,1.191,a+8.232,.402,this.stone);
      const motif=rot(0,slope).multiply(rot(PI*.25));
      this.box(j%2?lime:gold,2.85,a+.455,z,.225,.024,.225,this.flat,motif);
      this.box(pine,2.85,a+.473,z,.134,.021,.134,this.flat,motif);
      for(const s of [-1,1]){
        this.box(grey,2.85+s*3.39,-4.11,z,5.588,7.78,.4,this.stone);
      }
    }
    this.solid(2.85,-38.5,1.192,6.8,-7.66,u+.3);
    this.deck(2.85,-41.9,-48.3,17.22,u,false,-14);
    this.rail(2.85,u,-48.15,16.86,false,true);
    for(const s of [-1,1]){
      this.rail(2.85+s*8.45,u,-45.035,5.993,true,true);
      this.column(2.85+s*3.89,u,-43.87,4.38,1.31);
      this.lamp(2.85+s*3.21,u+2.8,-43.87,1.32,.774);
    }
    this.box(pine,2.85,u+3.956,-43.87,9.52,.493,.438,this.board);
    this.box(gold,2.85,u+3.711,-43.87,9.69,.061,.47);
    this.solid(2.85,-43.87,9.53,.475,u+3.67,u+4.44);
    this.roof(2.85,u+4.319,-43.87,11.24,3.5,1.26);
    for(const [x,z,w,count] of [[12.413,-34,7.33,2],[-9.11,-38.3,7.9,2],[-5.88,-51.14,7.76,3],[19.71,-43.4,9,4],[16,-56,8.3,5],[28,-49,8.3,2],[2.45,-60,11.67,3],[-19,-24,8.6,1]]){
      const foot=this.localGround(x,z)-.49;
      // Tiered foundations on lower slopes keep the pagodas above the
      // upper landing, with their masonry still reaching the ravine bed.
      const base=max(foot,z<=-49?1.6:z<-31?-.6:foot);
      if(base>foot){
        this.box(0x727b79,x,(base+foot)/2,z,w*.783,base-foot,w*.715,this.stone);
        this.box(lime,x,base-.11,z,w*.806,.24,w*.73,this.stone);
      }
      this.skyline(x,base,z,w,count);
      this.solid(x,z,w*.779,w*.71,foot,base+4.35+2.53*(count-1));
    }
  }
  maple(x:number,z:number,h:number,bearing:number){
    const y=this.localGround(x,z)-.16,r=this.r;
    // Keep the passage between the tea table and door visible. A branch
    // may bend over the rails, but it cannot cross the shot or the roof.
    const bend=(u:number)=>z<-16?u:x>0?max(u,3.95+.19*(u-3.95)):min(u,-3.03+.19*(u+3.03));
    const trunk:XYZ=[bend(x+.124*h*cos(bearing)),y+h*.59,z+.124*h*sin(bearing)];
    const crook:XYZ=[x-.056*h*cos(bearing),y+h*.347,z+.03*h*sin(bearing)];
    this.bar([x,y,z],crook,h*.049,0x473228,true);
    this.bar(crook,trunk,h*.032,0x473228,true);
    this.solid(x,z,.38,.381,y,y+h*.41);
    for(let j=0;j<11;j++){
      const angle=bearing+j*2.399963,span=h*r(.162,.423),dir=cos(angle),turn=sin(angle);
      const root=j<4?crook:trunk;
      const elbow:XYZ=[bend(root[0]+span*dir*.535),root[1]+h*r(.092,.271),root[2]+span*turn*.535];
      this.bar(root,elbow,h*.022,0x483224,true);
      for(const s of [-1,1]){
        const a=angle+s*.38;
        const point:XYZ=[bend(elbow[0]+span*.66*cos(a)),elbow[1]+h*r(.016,.176),elbow[2]+span*.66*sin(a)];
        this.bar(elbow,point,h*.011,0x593329,true);
        for(let k=0;k<5;k++){
          const color=[0xb3321c,0xab3017,0xd34e1d,0xf27b27,0xe99b37][Math.floor(r(0,5))];
          const size=min(h*r(.189,.395),max(.55,(abs(point[0]-.46)-2.24)*1.46));
          this.stamp('丹枫 · 叶簇',this.planes,this.foliage,color,point[0]+r(-.31,.31),point[1]+r(-.094,.319),point[2]+r(-.26,.26),
            size,.56*size,1,rot(k*2.32+a,r(-1.42,-.16),r(-.215,.215)));
        }
      }
    }
  }
  cliffs(){
    const r=this.r;
    // Tall stone shoulders frame the door; lower broken scree terraces open
    // toward the view beyond the tea table. No cliffs across the sun gap.
    for(const s of [-1,1]){
      for(let j=0;j<=18;j++){
        const z=8.96-j*1.291,x=s*(j<8?r(4.91,6.17):r(5.295,7.53));
        const h=j<6?r(6.51,11.37):j<9?r(4.53,7.26):r(1.075,3.838);
        const y=this.localGround(x,z),width=r(1.189,1.831);
        this.stamp('断层 · 岩茬',this.crag,this.flat,[0x545c61,0x777165,0x88755f,0x747670][j%4],x,y+h*.168,z,
          width,h*.76,r(1.2,2.74),rot(r(0,6),r(-.078,.076),s*r(-.067,.112)));
        this.solid(x,z,width*1.177,1.568,y-.11,y+h*.727);
        for(let k=0;k<5;k++){
          const a=x+r(-1.05,1.05),b=z+r(-.66,.66);
          this.stamp('崖肩 · 苔石',this.crag,this.flat,r()<.5?0x877f69:0x586749,a,y+.12,b,
            r(.344,.866),r(.203,.586),r(.61,1.524),rot(r(0,6.28)));
        }
      }
      for(let j=0;j<5;j++){
        const x=s*r(9.6,16.5),z=r(-16,5),y=this.localGround(x,z);
        this.stamp('山隙',this.crag,this.flat,0x5e6967,x,y,z,3.5,r(4.883,14.17),4.3,rot(j,.065,.183*s));
      }
    }
    for(const [x,z,h,a] of [[-4.49,-4.29,6.24,-.018],[5.15,-5.41,6.14,2.947],[-4.55,-12.31,6.41,-.025],
      [6.22,-13.74,7.47,2.639],[9.11,-26.79,5.06,2.51],[-3.31,-27.22,5.525,-.562],[-5.43,-33.78,5.78,-.413]])this.maple(x,z,h,a);
    this.tumbling();
  }
  tumbling(){
    const leaf=new T.BufferGeometry();
    leaf.setAttribute('position',new T.Float32BufferAttribute([
      0,.14,0,0,0,-1,.17,.035,-.37,.74,0,-.66,.49,.04,-.04,.91,0,.28,.19,0,.36,
      0,0,.99,-.19,0,.36,-.91,0,.28,-.49,.04,-.04,-.74,0,-.66,-.17,.035,-.37
    ],3));
    leaf.setIndex(Array.from({length:12},(_,i)=>[0,1+(i+1)%12,i+1]).flat());
    leaf.computeVertexNormals();
    const falling=new T.InstancedMesh(leaf,this.veil,52);
    falling.name='风过 · 卷叶';falling.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const palette=[0xf49334,0xb83d21,0xe36522,0xab291b];
    const tracks=Array.from({length:falling.count},(_,i)=>{
      falling.setColorAt(i,new T.Color(palette[i%4]));
      return {x:this.r(-3.1,3.1)+(i%3?0:2.85),z:i%3?this.r(-14.8,-1.6):this.r(-32,-25.25),
        phase:this.r(0,1),w:this.r(.042,.096),freq:this.r(.099,.155)};
    });
    for(let j=0;j<172;j++){
      const a=sin(j*1.273),s=a<0?-1:1,n=j%3;
      const x=n===0?2.85+s*this.r(1.77,2.44):n===1?this.r(.124,1.42)*s:s*this.r(1.96,2.86)+.44;
      const y=n===0?decks.bridge:n===1?decks.cabin:decks.pavilion;
      const z=n===0?this.r(-32.76,-26.18):n===1?this.r(-2.38,-.33):this.r(-12.87,-4.86);
      const w=this.r(.031,.074);
      this.stamp('积叶 · 枫色',leaf,this.veil,palette[j%4],x,y+.011+abs(a)*.009,z,w,w,w,rot(j*6.78),false);
    }
    const pose=new T.Matrix4(),angle=new T.Euler(),spin=new T.Quaternion(),v=vec(0,0,0),size=vec(1,1,1);
    falling.boundingSphere=new T.Sphere(vec(1.6,4.6,-16.9),19);
    this.root.add(falling);
    this.motions.push((time:number)=>{
      for(let i=0;i<tracks.length;i++){
        const a=tracks[i],phase=(a.phase+time*a.freq)%1;
        const w=a.w*min(1,phase*6,(1-phase)*9),t=time*1.88+i;
        const floor=a.z<-25?decks.bridge:a.z<-4.56?decks.pavilion:decks.cabin;
        v.set(a.x+.61*sin(t*.88)+.257*cos(t*1.53),floor+.07+4.53*(1-phase),a.z+.54*sin(t*.69));
        spin.setFromEuler(angle.set(t*.923,i+t*.49,sin(t)*.71));
        falling.setMatrixAt(i,pose.compose(v,spin,size.setScalar(max(.0001,w))));
      }
      falling.instanceMatrix.needsUpdate=true;
    });
  }
  finish(scene:T.Scene){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.packed,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.shades,3));
    geo.setIndex(this.roofIndices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const roof=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    roof.name='黛瓦 · 起翘与分水';roof.castShadow=roof.receiveShadow=true;
    this.root.add(roof);
    this.roofIndices.length=this.shades.length=this.packed.length=0;
    for(const {name,g,m,matrices,colors,shadow} of this.work.values()){
      const batch=new T.InstancedMesh(g,m,matrices.length);
      batch.name=name;batch.castShadow=shadow;batch.receiveShadow=!(m instanceof T.MeshBasicMaterial);
      matrices.forEach((matrix,i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,colors[i])});
      batch.computeBoundingSphere();batch.computeBoundingBox();batch.matrixAutoUpdate=false;
      this.root.add(batch);
    }
    this.work.clear();
    for(const {box} of this.floors)this.unindex.push(this.world.registerFloor(box));
    this.world.colliders.push(...this.colliders);
    scene.add(this.root);this.root.updateMatrixWorld(true);
    this.animate(0);
  }
  animate(time:number){if(!this.closed)for(const fn of this.motions)fn(time)}
  dispose(){
    if(this.closed)return;
    this.closed=true;this.root.removeFromParent();
    this.unindex.forEach(release=>release());this.unindex.length=this.motions.length=0;
    const owned=new Set(this.colliders),all=this.world.colliders;
    for(let i=all.length-1;i>=0;i--)if(owned.has(all[i]))all.splice(i,1);
    const dispose=new Set<{dispose():void}>();
    this.root.traverse(o=>{
      if(o instanceof T.InstancedMesh)dispose.add(o);
      if(o instanceof T.Mesh){
        dispose.add(o.geometry);
        for(const m of Array.isArray(o.material)?o.material:[o.material]){
          if(m.map)dispose.add(m.map);dispose.add(m);
        }
      }
    });
    dispose.forEach(d=>d.dispose());this.root.clear();
  }
}

export function makeStellarTerrace(scene:T.Scene,world:Host,origin:T.Vector3):StellarTerrace{
  const q=new Quarter(world,origin);
  const {cabin:c,pavilion:p,court:t,bridge:b}=decks;
  q.cabin();q.pavilion();q.town();q.cliffs();q.finish(scene);
  return {
    root:q.root,spawn:q.point(0,c,2.45),
    anchors:{threshold:q.point(0,c,-.39),pavilion:q.point(0,p,-9.45),terrace:q.point(2.15,t,-19.9),bridge:q.point(2.85,b,-29.5)},
    placements:{neighbor:q.point(1.42,p,-10.646),trader:q.point(.551,t,-19.15),envoy:q.point(4.15,b,-30.3)},
    props:{tablet:q.point(-1.23,c+.902,-.765),tea:q.point(1.66,p+1.024,-9.46),book:q.point(-.58,t+1.023,-19.865),lantern:q.point(5.505,b+1.59,-33.14)},
    colliders:q.colliders,floors:q.floors,
    update(time:number){q.animate(time)},dispose(){q.dispose()}
  };
}

