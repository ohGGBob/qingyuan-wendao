import * as T from 'three';
import {garmentCuts} from '../character/EverydayFigures';

// The background has to read both against a bright sky and under the low
// sun. Bake cloth folds and the aerial perspective into one opaque batch.
// No body gets a light, skeleton, invisible collider or dialogue name.
type XYZ = [number, number, number];
type Section = [number, number, number, number, number]; // centre, left/right, front/back
const {sin,cos,abs,max,min,PI}=Math;
const TAU=PI*2;
const robes=[
  [0x273445,0x42526a,0xaaa68a], [0x41414b,0x605760,0xb89b70],
  [0x253c40,0x3f5658,0xa0926a], [0x442d39,0x654242,0xae8455],
  [0x343142,0x514967,0xaca09c], [0x322f2c,0x534b3e,0xa5906b],
];
const leather=0x332831,boots=0x1c202b,hair=0x1d2029;
const uniforms=['mantle','runner','court','scholar','work','traveller'] as const;
const skyTone=new T.Color(0x9faeb7);
const tint=new T.Color();

class Host {
  private pos:number[]=[];
  private col:number[]=[];
  private ix:number[]=[];
  private ox=0;
  private oy=0;
  private oz=0;
  private yaw=0;
  private size=1;
  private lean=0;
  private shift=0;
  private air=0;
  private value=1;

  private vertex(x:number,y:number,z:number,colour:number,light:number){
    x+=(y-.91)*this.lean;
    const c=cos(this.yaw),s=sin(this.yaw);
    const wx=this.ox+this.size*(x*c+z*s),wy=this.oy+y*this.size,wz=this.oz+this.size*(z*c-x*s);
    const i=this.pos.length/3;
    this.pos.push(wx,wy,wz);
    tint.setHex(colour).multiplyScalar(this.value*light).lerp(skyTone,this.air);
    this.col.push(tint.r,tint.g,tint.b);
    return i;
  }
  // Elliptical sections are shared across each loop. The scalloped, swept
  // open hem and the shorter inner tunic leave both feet visible beneath.
  private loft(n:number,colour:number,rings:Section[],hem=false,caps=false){
    const base=this.pos.length/3;
    for(let l=0;l<rings.length;l++){
      const [x,y,z,r,d]=rings[l];
      for(let j=0;j<n;j++){
        const a=TAU*j/n,u=sin(a),v=cos(a),pleat=j%2===0?1:.92;
        const curve=hem?max(0,1-y)*(.095*u+.044*sin(3*a+this.shift)):0;
        const edge=hem?pleat:1;
        const fill=.58+.50*max(0,.61*v-.83*u)+.22*max(0,-v-.6*u);
        const k=this.vertex(x+r*u*edge,y+curve,z+d*v,colour,fill*(hem?pleat*pleat:1));
        if(l){
          const b=j===0?k+n-1:k-1;
          this.ix.push(b-n,k-n,b,b,k-n,k);
        }
      }
    }
    if(caps)for(let j=1;j<n-1;j++){
      const end=base+n*(rings.length-1);
      this.ix.push(base,base+j+1,base+j,end,end+j,end+j+1);
    }
  }
  private patch(colour:number,...paired:XYZ[]){
    const start=this.pos.length/3;
    paired.forEach(([x,y,z],k)=>{
      this.vertex(x,y,z,colour,k%2?.72:1.08);
      if(k>=2)this.ix.push(start+k-2,start+k-1,start+k);
    });
  }
  // A sleeve bends at the elbow. Keep each seam perpendicular to its
  // centre line so a folded arm stays a volume when seen from underneath.
  private sleeve(colour:number,centre:XYZ[],width:number[],n:number){
    const d=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),tail=new T.Vector3();
    const side=new T.Vector3(1,0,0),up=new T.Vector3(0,0,1);
    for(let l=0;l<centre.length;l++){
      const [x,y,z]=centre[l];
      d.fromArray(centre[Math.min(l+1,centre.length-1)]).sub(tail.fromArray(centre[Math.max(0,l-1)])).normalize();
      v.crossVectors(d,Math.abs(d.x)>.95?up:side).normalize();
      u.crossVectors(v,d);
      for(let j=0;j<n;j++){
        const angle=j*TAU/n,c=cos(angle),s=sin(angle),r=width[l];
        const a=c*u.x+s*v.x,b=c*u.y+s*v.y,h=c*u.z+s*v.z;
        const k=this.vertex(x+r*a,y+r*b,z+r*h,colour,.61+.56*max(0,-a*.85+h*.5));
        if(l){
          const before=j===0?k+n-1:k-1;
          this.ix.push(before-n,k-n,k,before-n,k,before);
        }
      }
    }
    const last=this.pos.length/3-n;
    for(let j=1;j<n-1;j++)this.ix.push(last,last+j,last+j+1);
  }

  draw(row:number,k:number,x:number,y:number,z:number,near:boolean){
    const f=2.39996323*k+.13*row;
    this.shift=f;
    this.ox=x;this.oy=y;this.oz=z;
    this.yaw=-.022*x+.28*sin(f*1.7);
    const kind=(k+Math.floor(k/3)+row*2)%uniforms.length;
    const cut=garmentCuts[uniforms[kind]];
    this.size=.966+.084*sin(f*1.31)+(kind===4?.042:0);
    this.lean=.031*sin(f*.56);
    this.air=.006+min(.224,.010*row+.0028*row*row);
    this.value=1.015+.21*cos(f*.615);
    const wind=.11+.087*sin(f*.945),scale=(kind===4?1.094:1.002)+.086*cos(f*1.41);
    const trunk=scale*cut.yoke,belt=scale*cut.waist,kilt=scale*cut.skirt;
    const [base,wrap,edge]=robes[(k+2*row+Math.floor(k/5))%robes.length];
    const skin=[0xba8869,0xa77c5e,0xbd9374][k%3];
    const n=near?7:5,arm=near?6:4;
    const drape=.04+cut.drop*.763+.049*sin(f*1.14),shirt=1.28+.028*sin(f);
    const posture=(k+row+Math.floor(k/7))%5,cap=(3*k+2*row+Math.floor(k/4))%7;
    for(const side of [-1,1]){
      const t=(kind===4?.139:.104)*side,drop=side>0?.035*sin(f):-.032*sin(f);
      const reach=(side>0?.061:-.044)*cos(f);
      this.loft(4,boots,[[t,drop,reach+.052,.061,.132],[t,drop+.081,reach+.044,.068,.126],
       [t*.95,max(.351,drape+.145),reach*.3,.083,.079]]);
      this.patch(boots,[t-.063,drop,reach+.051],[t,drop,reach+.18],
       [t,drop,reach-.079],[t+.063,drop,reach+.051]);
    }
    const skirt:Section[]=[[wind,drape,-.086,.303*kilt,.252],[wind*.92,drape+.059,-.074,.296*kilt,.239],
      [.036,.57,-.044,.221*kilt,.198],[0,.976,0,.157*belt,.135]];
    this.loft(near?10:7,base,skirt,true);
    this.loft(near?10:7,wrap,[skirt[0],[wind,drape+.032,-.084,.307*kilt,.253]],true);
    this.loft(n,wrap,[[0,.905,0,.161*belt,.14],[0,1.08,0,.178*scale,.147],
      [0,shirt+.065,0,.249*trunk,.141],[0,shirt+.138,.002,.103,.093]]);
    this.loft(n,leather,[[0,.90,0,.174*belt,.152],[0,1.006,0,.183*belt,.154]]);
    const badge=k%2?.031:.06;
    this.patch(edge,[-badge,.978,.158],[badge,.978,.158],[-badge,.937,.158],[badge,.937,.158]);
    this.patch(base,[-.13,shirt+.108,.085],[-.082,shirt+.124,.092],
     [.005,1.21,.156],[.068,1.225,.152],[.153,1.06,.104],[.156,1.13,.097]);
    this.patch(edge,[.11,shirt+.12,.09],[.135,shirt+.09,.094],
     [-.047,1.186,.154],[-.032,1.162,.154],[-.128,1.059,.126],[-.121,1.032,.126]);
    // Split front tab and two different lengths of loose sash.
    this.patch(wrap,[-.063,.902,.159],[.061,.902,.159],[-.075,.61,.173],[.096,.596,.17],
      [wind*.68-.083,drape+.13,.18],[wind*.68+.109,drape+.058,.169]);
    if(k%3!==1)this.patch(edge,[.084,.944,.158],[.11,.922,.154],[.18,.779,.147],[.207,.798,.143],
      [wind*1.23+.221,.54+.052*cos(f),.153],[wind*1.24+.258,.58,.134]);
    for(const side of [-1,1]){
      const fold=posture===2||posture===0&&side===1||posture===3&&side===-1;
      const upper:XYZ=[side*.196*trunk,shirt+.04,0];
      const elbow:XYZ=[side*(.292*trunk+.06*cos(f+side)),fold?1.065:.999,fold?.092:-.013];
      const wrist:XYZ=fold?[side*.086,1.133+(side+1)*.056,.209]:
       [side*(.265+.054*sin(f+side)),.786+.04*cos(f+side),.145+.074*sin(f*.65+side)];
      const finger:XYZ=fold?[side*-.077,wrist[1]+.042,.224]:
       [wrist[0]-.025*side,wrist[1]-.108,wrist[2]+.033];
      const cuff:XYZ=[wrist[0]*.71+elbow[0]*.29,wrist[1]*.71+elbow[1]*.29,wrist[2]*.71+elbow[2]*.29];
      const radius=(fold?.101:.124)*cut.sleeve;
      this.sleeve(base,[upper,elbow,cuff],[.116,.09*scale,radius],arm);
      this.sleeve(wrap,[cuff,wrist],[radius,.087*cut.sleeve],arm);
      this.sleeve(skin,[wrist,finger],[.046,.033],4);
      if(near)this.sleeve(edge,[cuff,[cuff[0]*.72+wrist[0]*.28,cuff[1]*.72+wrist[1]*.28,cuff[2]*.72+wrist[2]*.28]],
        [radius+.002,.91*radius+.008],arm);
    }
    const mantle=kind===0||kind===2||kind===4;
    this.loft(n,kind===4?leather:base,[[0,shirt-(kind===4?.12:.03),-.016,(mantle?.379:.29)*trunk,.17],
      [0,shirt+.083,-.013,.254*trunk,.151],[0,shirt+.156,-.024,.114,.121]]);
    if(kind===4||kind===0){
      // Stiff guards rise outside the shoulder. A lighter woven underside
      // separates the dark collar from the raised sleeves behind it.
      for(const sign of [-1,1]){
        const x=sign*(kind===0?.39:.37)*trunk;
        this.patch(kind===4?wrap:base,[sign*.079,1.457,-.088],[sign*.105,1.414,.108],
          [x,1.369,.007],[x*.931,1.265,.121],[x*.81,1.211,.004]);
        this.patch(edge,[sign*.101,1.42,.118],[sign*.127,1.433,.105],
          [x*.956,1.351,.041],[x,1.369,.01]);
      }
    }
    if(mantle)this.patch(wrap,[-.289,shirt,.008],[.271,shirt,-.028],[-.306,1.01,-.152],[.354,1.02,-.177],
      [-.262,.56,-.306],[.431+wind,.456,-.35],[wind-.239,.282,-.411],[wind+.38,.41,-.431]);
    // Heads turn towards the meeting rather than staring at the lens.
    const off=.043*sin(f*3.4),top=shirt+.315;
    this.loft(n,skin,[[0,top-.21,.037,.054,.055],[off*.66,top-.12,.036,.097,.094],
      [off,top+.008,0,.112,.116],[off,top+.04,-.004,.088,.102]]);
    this.loft(n,hair,[[off,top-.026,-.024,.122,.149],[off,top+.056,-.019,.128,.14],
      [off,top+.115,-.044,.084,.081]],false,true);
    if(cap===4||cap===5){
      // The low flared-brim cap and the taller tapered one have different
      // silhouettes even in a backlit frame and are not mirrored per row.
      const r=cap===4?.233:.157,y=cap===4?.167:.25;
      this.loft(near?9:6,cap===4?wrap:base,[[off,top+.011,-.02,r,r*.91],
        [off,top+.057,-.029,r*.812,r*.752],[off+.012,top+y,-.074,cap===4?.036:.082,.084]],false,true);
      this.loft(near?9:6,edge,[[off,top-.006,-.023,r,r*.93],[off,top+.018,-.022,r,r*.93]]);
    }else if(cap===6){
      this.loft(n,wrap,[[off,top-.061,-.037,.157,.16],[off,top+.048,-.041,.164,.163],
        [off,top+.142,-.049,.077,.075]],false,true);
      this.patch(edge,[off-.154,top+.041,.021],[off-.106,top+.079,.021],
        [off+.049,top+.015,.149],[off+.132,top+.024,.093],[off+.159,top+.014,.02]);
    }else{
      if(cap!==3)this.loft(5,cap===1?wrap:hair,[[off,top+.069,-.102,.055,.053],
        [off+.009,top+.145,-.123,.069,.063],[off+.019,top+.195,-.12,.031,.033]],false,true);
      if(cap!==0)this.loft(n,cap===3?wrap:edge,[[off,top-.028,-.014,.128,.153],
        [off,top+.011,-.015,.131,.15]]);
      if(cap===1||cap===2)this.patch(wrap,[off-.047,top+.125,-.117],[off+.041,top+.129,-.115],
        [off+.192,top+.186,-.156],[off+.181,top+.115,-.164],
        [off+.316+wind,top+.148,-.28],[off+.294+wind,top+.104,-.273]);
    }
    this.patch(hair,[off-.106,top,.052],[off+.107,top,.055],[off-.103,top-.035,.104],
      [off+.093,top-.039,.115],[off-.015,top-.047,.13]);
    const tail=cap===1?.948:cap===3||cap===5?1.385:1.18;
    this.patch(hair,[off-.084,top,-.091],[off+.109,top,-.097],[.008,1.43,-.148],[.147,1.42,-.162],
      [.061+wind,tail,-.191],[.128+wind,tail+.07,-.188]);
    if(near){
      if(cap===3||cap===5||kind===4)this.loft(5,hair,[[off*.68,top-.136,.094,.067,.043],
        [off*.52,top-.196,.136,.048,.032],[off*.47,top-.26,.172,.009,.017]]);
      const faceY=top-.091;
      this.patch(skin,[off-.023,faceY+.014,.127],[off+.019,faceY+.009,.126],
        [off+.003,faceY-.039,.16],[off+.011,faceY-.05,.109]);
      for(const s of [-1,1]){
        this.patch(hair,[off+s*.087,top+.017,.062],[off+s*.109,top+.01,.058],
         [off+s*.087,top-.139,.058],[off+s*.115,top-.207,.027]);
        this.patch(hair,[off*.79+s*.012,top-.085,.133],[off*.79+s*.08,top-.073,.111],
          [off*.79+s*.038,top-.095,.134]);
        this.patch(hair,[off*.79+s*.02,top-.107,.13],[off*.79+s*.075,top-.105,.109],
          [off*.79+s*.041,top-.119,.13]);
      }
      if(k%2===0)this.patch(wrap,[.031,top+.083,-.107],[.021,top+.034,-.106],
        [.211,top+.041,-.194],[.183,top-.003,-.199],
        [.355+wind,top-.066,-.313],[.338+wind,top-.111,-.331]);
    }
  }
  finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    g.setIndex(this.ix);g.computeBoundingSphere();
    const body=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
    body.name='两翼 · 护肩、束袖与风帽';
    return body;
  }
}

export function distantRanks(compact:boolean){
  const group=new T.Group(),batch=new Host();
  group.name='慕兰来阵 · 云上';
  // Two broken crescents. Leave a negative space behind the two speakers
  // and behind the descending red light; let the distant files close it.
  const files=compact?[7,9,11,12,11,11]:[10,13,16,18,18,17,13,11];
  let k=0;
  for(let row=0;row<files.length;row++){
    for(let i=0;i<files[row];i++,k++){
      const f=2.39996323*k+.38;
      const side=(i+row)%2===0?1:-1,j=Math.floor(i/2);
      const spacing=compact?2.52:2.08;
      const arc=.038*j*j;
      const z=-44.1-3.35*row-.87*sin(f*1.78)+arc;
      const centre=-3.67+.169*(-z-33.2);
      const neck=row<2?3.86+.36*row:row<4?2.4:1.08;
      const x=centre+side*(neck+spacing*j+.37*sin(f*2.2)+.26*(row%2));
      const y=56.47+.43*row+.38*cos(f*.58)+.42*sin(j*.77+.91*row)+.17*j;
      batch.draw(row,k,x,y,z,row<2);
    }
  }
  group.userData.ranks=k;
  group.add(batch.finish());
  return group;
}
