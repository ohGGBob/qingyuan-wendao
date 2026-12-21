/** Building pieces for the small street on the other side of the quay gate.
 * No dependency on story progress and no global scene or texture cache. */
import * as T from 'three';
import {HarborKit,patch,texture,seedGenerator,rot,PI,abs,sin,cos,max,min,pow,V,type XYZ} from './HarborKit';
import {lantern} from './Quay';

type Pigment=number|T.Color;
type Paint=T.Material;
export const ink=0x292829, soot=0x40302d, timber=0x754130, lacquer=0x983726, bronze=0xd39b4b, verdigris=0x3e7368;
const PALETTE=[0x4a2c24,0x673628,0x935337,0x703a2c,0x583428];
const lightExtent=new V(60,16,76),lightBase=new V(-30,-1,-64);
const TX=128,TY=32,TZ=160;
const ld=new V(TX,TY,TZ).divide(lightExtent);

/** Neighbouring pools of lamplight, sampled in local space. One light lookup
 * shades an entire district; no per-lantern Three lights or draw passes. */
class Pools{
  private light=new Uint8Array(TX*TY*TZ);
  readonly map=new T.Data3DTexture(this.light,TX,TY,TZ);
  constructor(){
    const t=this.map;t.format=T.RedFormat;t.minFilter=t.magFilter=T.LinearFilter;
    t.unpackAlignment=1;t.needsUpdate=true;
  }
  add(x:number,y:number,z:number,p:number){
    const x0=(x-lightBase.x)*ld.x-.5,y0=(y-lightBase.y)*ld.y-.5,z0=(z-lightBase.z)*ld.z-.5;
    const reach=3.58;
    for(let c=max(0,Math.floor(z0-reach*ld.z));c<=min(TZ-1,z0+reach*ld.z);c++)
      for(let b=max(0,Math.floor(y0-reach*ld.y));b<=min(TY-1,y0+reach*ld.y);b++){
        const d=((b-y0)/ld.y)**2+((c-z0)/ld.z)**2;
        if(d>reach*reach)continue;
        for(let a=max(0,Math.floor(x0-reach*ld.x));a<=min(TX-1,x0+reach*ld.x);a++){
          const s=d+((a-x0)/ld.x)**2;
          if(s>reach*reach)continue;
          const index=a+TX*(b+TY*c);
          this.light[index]=min(255,this.light[index]+Math.round(p*178*(1-s/(reach*reach))/(.48+s*.55)));
        }
      }
  }
}

function tileSkin(){
  const rng=seedGenerator(4720);
  return texture(1024,384,c=>{
    for(let i=0;i<40;i++){
      const x=i*25.6;
      const g=c.createLinearGradient(x,0,x+25.6,0);
      for(const [t,v] of [[0,73],[.062,107],[.18,228],[.27,191],[.355,73],[.42,124],[.98,190]]){
        g.addColorStop(t,'rgb('+[v,v,v+3].join(',')+')');
      }
      c.fillStyle=g;c.fillRect(x,0,27,384);
      for(let j=0;j<11;j++){
        const y=j*34.909;
        c.fillStyle=rng()<.32?'#0001':'#d8dbec12';c.fillRect(x,y,24,34);
        c.fillStyle='#0e152878';c.fillRect(x+4,y+1,24,2);c.fillStyle='#d5dcef51';c.fillRect(x+1,y,24,.9);
      }
    }
  });
}

function flagstone(){
  const rng=seedGenerator(30076);
  return texture(288,144,c=>{
    c.fillStyle='#ede7df';c.fillRect(0,0,288,144);
    for(let i=0;i<960;i++){
      const x=rng(0,288),y=rng(0,144);
      c.fillStyle=i%3?'rgba(54,63,62,.043)':'rgba(255,253,212,.091)';
      c.beginPath();c.ellipse(x,y,rng(2,26),rng(.4,6),rng(-.6,.47),0,PI*2);c.fill();
    }
    for(let i=0;i<3380;i++){
      c.fillStyle=i%4?'rgba(35,38,35,.107)':'rgba(253,234,223,.66)';c.fillRect(rng(0,288),rng(0,144),rng(.45,2.52),rng(.36,1.28));
    }
    for(let i=0;i<7;i++){
      c.lineWidth=1.62;c.strokeStyle=['#595958','#7b736a','#a3968d','#c2bdae','#ede6d3','#f9eac8','#fff3'][i];
      c.strokeRect(i+.5,i+.5,287-i*2,143-i*2);
    }
    for(let i=0;i<14;i++){
      const x=rng(5,282),y=i%2?2:142;
      c.fillStyle='#544a3e61';c.beginPath();c.moveTo(x,y);c.lineTo(x+rng(1,12),y);c.lineTo(x+rng(-1,4),y+(i%2?1:-1)*rng(1,5));c.fill();
    }
  });
}

function plaster(){
  const rng=seedGenerator(21695);
  return texture(512,384,c=>{
    c.fillStyle='#ebe4d1';c.fillRect(0,0,512,384);
    for(let i=0;i<7800;i++){
      c.fillStyle=i%4?'rgba(117,97,89,.038)':'rgba(255,251,237,.375)';
      c.fillRect(rng(0,512),rng(0,384),rng(.34,3.1),rng(.24,3.6));
    }
    for(let i=0;i<112;i++){
      c.fillStyle='rgba(59,65,59,.017)';
      c.beginPath();c.ellipse(rng(0,512),rng(0,384),rng(6,46),rng(21,109),rng(-.6,.7),0,PI*2);c.fill();
    }
    const g=c.createLinearGradient(0,0,0,384);
    for(const [stop,col] of [[0,'#63553faf'],[.22,'#51453800'],[.66,'#3c342400'],[1,'#55493585']] as const)g.addColorStop(stop,col);
    c.fillStyle=g;c.fillRect(0,0,512,384);
  });
}

function title(label:string,vertical:boolean,cloth:boolean){
  const n=label.length;
  const w=vertical?232:n*214,h=vertical?n*221:250;
  return texture(w,h,c=>{
    c.fillStyle=cloth?'#f3cc91':'#211f20';c.fillRect(0,0,w,h);
    const edge=cloth?'#a43826':'#dca654';c.strokeStyle=edge;
    for(const t of [6,11]){c.lineWidth=t===6?4:1.7;c.strokeRect(t,t,w-t*2,h-t*2)}
    for(const x of [0,w])for(const y of [0,h]){
      c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1);
      c.lineWidth=3;c.beginPath();c.moveTo(12,46);c.lineTo(23,46);c.lineTo(23,23);c.lineTo(46,23);c.lineTo(46,12);c.stroke();c.restore();
    }
    c.textAlign='center';c.textBaseline='middle';c.font='bold 165px "STKaiti", "KaiTi", "Noto Serif CJK SC", "SimSun", serif';
    for(let i=0;i<n;i++){
      const x=vertical?w*.5:w*(n-i-.5)/n,y=vertical?h*(i+.5)/n:h*.49;
      c.fillStyle=cloth?'#a7502e':'#763b22';c.fillText(label[i],x+2.1,y+2.2,185);
      c.fillStyle=cloth?'#561f16':'#ffe29e';c.fillText(label[i],x,y-1,185);
    }
    c.fillStyle='#ac351c';c.fillRect(24,h-47,19,21);c.fillStyle='#f0b173';c.fillRect(30,h-42,1.8,12);c.fillRect(35,h-43,1.8,10);
  });
}

/** Brush bands on the curved surface, rather than a flat photograph on the
 * table. V follows the pottery wheel profile from its foot to the inside. */
function blueGlaze(){
  return texture(768,448,c=>{
    c.fillStyle='#fbf6e9';c.fillRect(0,0,768,448);
    const r=seedGenerator(573699);
    for(let i=0;i<3700;i++){
      c.fillStyle='rgba(74,95,109,.035)';c.fillRect(r()*768,r()*448,r(1,4),r(.5,2.6));
    }
    c.strokeStyle='#2b587a';c.fillStyle='#245872';c.lineWidth=2.3;
    for(const t of [67,73,98,298,304,374,381])c.fillRect(0,t,768,3);
    for(let i=-1;i<13;i++){
      const x=i*64;
      c.beginPath();c.moveTo(x,84);c.quadraticCurveTo(x+16,71,x+32,85);c.quadraticCurveTo(x+48,98,x+64,84);c.stroke();
      c.beginPath();c.moveTo(x,324);c.quadraticCurveTo(x+27,393,x+64,329);c.stroke();
      c.beginPath();c.moveTo(x,324);c.lineTo(x+32,367);c.lineTo(x+64,324);c.stroke();
      if(i%2)continue;
      c.beginPath();c.moveTo(x,199);c.bezierCurveTo(x+35,247,x+66,124,x+128,199);c.stroke();
      for(let n=0;n<6;n++){
        c.save();c.translate(x+36,207);c.rotate(n*PI/3);
        c.beginPath();c.moveTo(2,0);c.bezierCurveTo(14,-20,47,-8,38,0);c.bezierCurveTo(46,7,21,16,2,0);c.fill();c.restore();
      }
      c.save();c.translate(x+87,179);c.rotate(-.673);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(10,20,47,0);c.quadraticCurveTo(19,7,0,0);c.fill();
      c.restore();
    }
  });
}

const slope=(u:number,v:number,side:number):XYZ=>[
  (u-.5)*(.537+.463*v),
  pow(1-v,1.69)+.325*pow(abs(2*u-1),5.5)*v*v,
  side*v*.5
];
const hipped=(u:number,v:number):XYZ=>{
  const r=abs(2*u-1),shoulder=1-r;
  return [.2685+.2315*v,pow(1-v,1.69)+.325*v*v*pow(r,3)+.035*shoulder*v,(u-.5)*v];
};
export class WardAtelier extends HarborKit{
  readonly night={value:0};
  private pools=new Pools();
  readonly paver=this.mat(flagstone());
  readonly lime=this.mat(plaster());
  readonly tiles=this.mat(tileSkin(),true);
  readonly roofs=[patch(16,7,(u,v)=>slope(u,v,-1)),patch(16,7,(u,v)=>slope(u,v,1)),patch(8,6,hipped)];
  readonly medallion=new T.TorusGeometry(1,.11,6,20);
  readonly pole=new T.CylinderGeometry(1,1,1,16);
  readonly face=new T.PlaneGeometry();
  readonly apron=patch(12,6,(a,b)=>[(a-.5),-.41*b-.16*sin(b*PI)+.09*pow(abs(a-.5)*2,2)*b,b]);
  readonly plaques=new Map<string,T.MeshBasicMaterial>();
  readonly highlights:T.MeshBasicMaterial[]=[];
  readonly brass=this.polish(this.mat(),.21);
  readonly porcelain=this.polish(this.mat(blueGlaze(),true),.44);
  readonly tea=this.polish(this.mat(null,true),.53);
  readonly tangentShade=new T.MeshBasicMaterial({
    map:texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(19,12,13,.71)');g.addColorStop(.41,'rgba(19,12,13,.45)');
      g.addColorStop(.73,'rgba(19,12,13,.157)');g.addColorStop(1,'rgba(19,12,13,0)');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }),
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,fog:false
  });
  contact(x:number,y:number,z:number,w:number,d:number){
    this.at('器底阴翳',this.face,this.tangentShade,0xffffff,x,y+.0025,z,w,d,1,rot(0,-PI/2),false);
  }
  readonly glazeRing=new T.TorusGeometry(1,.019,5,34);
  private polish(m:T.MeshLambertMaterial,strength:number){
    const base=m.onBeforeCompile;
    m.onBeforeCompile=(shader,renderer)=>{
      base.call(m,shader,renderer);
      shader.uniforms.polishStrength={value:strength};
      shader.fragmentShader='uniform float polishStrength;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 gNormal=(vec4(normal,0.)*viewMatrix).xyz;
        vec3 ray=reflect(-normalize(toEye),gNormal);
        float glint=pow(max(0.,dot(ray,normalize(vec3(.45,1.,.5)))),49.);
        float edge=pow(1.-clamp(dot(normalize(toEye),gNormal),0.,1.),4.);
        float window=pow(max(-ray.z,0.),7.)*smoothstep(-.12,.08,ray.y)*(1.-smoothstep(.28,.48,ray.y));
        outgoingLight+=polishStrength*(vec3(1.,.774,.521)*glint*1.25+vec3(.611,.878,1.)*(.29*edge+.78*window))
           *(1.-wardNight*.83)*(1.-smoothstep(8.,34.,eyeDist));
        #include <opaque_fragment>
      `);
    };
    return m;
  }
  constructor(origin:T.Vector3){
    super(origin);
    this.root.name='嘉元城 · 街市外巷';
    this.brass.emissive.setRGB(.036,.016,.004);
  }
  override glow(x:number,y:number,z:number,power:number){this.pools.add(x,y,z,power)}
  setLight(t:number,n:number){
    this.night.value=n;this.time.value=t;
    this.silk.color.setScalar((.335+1.29*n)*(1+.036*sin(t*2.36)+.019*sin(t*4.24)));
    this.lattice.color.setRGB(.266+n*1.94,.327+n*1.29,.409+n*.57);
    this.fire.color.setScalar(.271+n*1.97);
    for(const mat of this.highlights)mat.color.setScalar(.86-.31*n);
    for(const animate of this.animations)animate(t);
  }
  free(){this.pools.map.dispose();this.plaques.clear();this.animations.length=0;this.highlights.length=0}
  override mat(map:T.Texture|null=null,double=false){
    // Deferred uniforms: the base constructor also builds materials using this hook.
    const m=new T.MeshLambertMaterial({map,fog:false,side:double?T.DoubleSide:T.FrontSide});
    m.onBeforeCompile=shader=>{
      shader.uniforms.wardPools={value:this.pools.map};
      shader.uniforms.wardOrigin={value:this.origin};
      shader.uniforms.wardNight=this.night;
      shader.vertexShader='uniform vec3 wardOrigin; varying vec3 wardLocal;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        wardLocal=(modelMatrix*wp).xyz-wardOrigin;
      `);
      shader.fragmentShader=`
        uniform vec3 wardOrigin;
        uniform highp sampler3D wardPools;
        uniform float wardNight;
        varying vec3 wardLocal;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 toEye=cameraPosition-wardOrigin-wardLocal;
        float eyeDist=length(toEye);
        vec3 pool=(wardLocal-vec3(-30.,-1.,-64.))/vec3(60.,16.,76.);
        float lamp=texture(wardPools,pool).r;
        lamp*=1.-smoothstep(.485,.508,max(max(abs(pool.x-.5),abs(pool.y-.5)),abs(pool.z-.5)));
        vec3 surfaceColor=diffuseColor.rgb;
        float upward=smoothstep(.85,.96,(vec4(normal,0.)*viewMatrix).y);
        float warm=pow(max(0.,dot(normalize(-toEye),vec3(.378,.825,.418))),5.);
        vec3 atmospheric=mix(vec3(.182,.296,.438),vec3(.72,.592,.347),warm);
        vec3 air=mix(atmospheric,vec3(.041,.084,.17),wardNight);
        float depth=1.-exp(-max(0.,eyeDist-10.)*.0054);
        // Cool reflected skylight in bracket shadows, with a warm knee close to the lamps.
        vec3 tint=mix(vec3(.92,.946,1.014),vec3(.66,.84,1.08),wardNight);
        outgoingLight=tint*outgoingLight+surfaceColor*mix(vec3(.118,.14,.173),vec3(.034,.056,.12),wardNight);
        outgoingLight+=vec3(.003,.006,.009);
        outgoingLight+=(surfaceColor+.022)*vec3(1.,.434,.157)*lamp*(.206+3.125*wardNight);
        if(wardLocal.y<.1&&upward>.1) {
          float fleck=fract(sin(dot(floor(wardLocal.xz*8.),vec2(4.715,57.47)))*138.1);
          float glaze=pow(1.-abs(normalize(toEye).y),3.0)*(.05+.058*fleck);
          outgoingLight+=glaze*(air+lamp*vec3(.61,.31,.095))*upward;
        }
        outgoingLight=mix(outgoingLight,air,depth*.85);
        #include <opaque_fragment>
      `);
    };
    return m;
  }
  near(x:number,z:number,yaw=0){return new Face(this,x,z,yaw)}
  label(label:string,vertical:boolean,cloth:boolean){
    const key=label+vertical+cloth;
    let m=this.plaques.get(key);
    if(!m){
      m=new T.MeshBasicMaterial({map:title(label,vertical,cloth),fog:false});
      this.plaques.set(key,m);this.highlights.push(m);
    }
    return m;
  }
  wood(){return PALETTE[Math.floor(this.rand(0,PALETTE.length))]}
}

/** A facade looks out toward +v. World bank, central avenue and back lane
 * share the same eaves, shutters and carved brackets, not a copied town block. */
export class Face{
  private c:number;private s:number;private q:T.Quaternion;
  constructor(readonly k:WardAtelier,readonly x:number,readonly z:number,readonly yaw=0){
    this.c=cos(yaw);this.s=sin(yaw);this.q=rot(yaw);
  }
  at(u:number,y:number,v:number):XYZ{return [this.x+u*this.c+v*this.s,y,this.z-u*this.s+v*this.c]}
  solid(u:number,base:number,v:number,w:number,h:number,d:number){
    const [x,y,z]=this.at(u,base,v);
    this.k.solid(x,y,z,abs(this.c)*w+abs(this.s)*d,h,abs(this.c)*d+abs(this.s)*w);
  }
  b(c:Pigment,u:number,y:number,v:number,w:number,h:number,d:number,m:Paint=this.k.flat,cast=true){
    this.k.box(c,...this.at(u,y,v),w,h,d,this.q,m,cast);
  }
  line(a:XYZ,b:XYZ,r:number,c:Pigment,cast=false){this.k.beam(this.at(...a),this.at(...b),r,c,false,cast)}
  post(c:number,u:number,base:number,v:number,r:number,h:number,ornate=false){
    const k=this.k;
    k.at('楹柱',k.pole,k.flat,c,...this.at(u,base+h*.5,v),r,h,r,this.q,true);
    if(!ornate)return;
    for(const [height,radius,col,thick] of [[.077,1.42,0x74655b,.154],[.194,1.28,0xa5947a,.108],[.276,1.12,0x665047,.066],[.339,1.08,bronze,.034],[h-.196,1.14,bronze,.045],[h-.112,1.16,soot,.109]])
      k.at('柱础',k.post,col===bronze?k.brass:k.flat,col,...this.at(u,base+height,v),radius*r,thick,radius*r,this.q,false);
  }
  paper(u:number,y:number,v:number,s=1){
    const base=y+s*.554;
    this.line([u,base,.01],[u,base,v+.16],.038*s,0x553120,true);
    this.line([u,base,v],[u,y+.282*s,v],.013*s,0x876443);
    lantern(this.k,...this.at(u,y,v),s);
  }
  tablet(word:string,u:number,y:number,v:number,w:number,h:number,vertical=false,cloth=false){
    const k=this.k;
    this.b(cloth?0xa05d29:soot,u,y,v,w+.11,h+.091,.118,k.plank);
    this.b(bronze,u,y,v+.063,w+.038,h+.039,.023,k.brass,false);
    k.at('匾 · '+word,k.face,k.label(word,vertical,cloth),0xffffff,...this.at(u,y,v+.077),w,h,1,this.q,false);
  }
  rail(x:number,y:number,z:number,w:number,h:number,c=timber,n=3){
    this.b(c,x,y+h,z,w,.097,.122);
    this.b(c,x,y+.115,z,w,.086,.109);
    const count=Math.ceil(w/.49);
    for(let i=0;i<=count;i++){
      const u=x-w/2+w*i/count;
      this.b(i%n===0?soot:c,u,y+h*.5,z,.065,h,.086,this.k.flat,false);
      if(i%n===0)this.b(0xd6a05f,u,y+h*.727,z,.071,.042,.102,this.k.brass,false);
    }
    this.b(c,x,y+h*.698,z,w,.047,.072,this.k.flat,false);
  }
  lattice(u:number,y:number,v:number,w:number,h:number,c:number,lit=true,ornate=false){
    const k=this.k;
    this.b(lit?0xffca78:0x72584b,u,y,v,w,h,.08,lit?k.lattice:k.flat,false);
    if(lit)k.glow(...this.at(u,y,v+.228),.56);
    const count=max(3,Math.ceil(w/(ornate?.186:.32)));
    for(let i=0;i<=count;i++){
      const t=i/count,x=u+w*(t-.5);
      this.b(c,x,y,v+.063,i%3===0?.058:.031,h+.06,.054,k.flat,false);
    }
    for(const sign of [-1,1]){
      this.b(c,u,y+sign*h*.493,v+.063,w+.113,.089,.085,k.flat,false);
      this.b(c,u,y+sign*h*.302,v+.063,w+.071,.048,.073,k.flat,false);
      if(ornate)for(let i=0;i<count;i+=2){
        const r=Math.min(w/count,h*.094),x=u+w*((i+.824)/count-.5);
        this.line([x-r*.69,y+sign*h*.395,v+.097],[x,y+sign*h*.44,v+.097],.016,c);
        this.line([x+r*.69,y+sign*h*.395,v+.097],[x,y+sign*h*.44,v+.097],.016,c);
      }
    }
  }
  bracket(u:number,y:number,v:number,s=1,premium=false){
    const k=this.k;
    for(let i=0;i<3;i++){
      const col=premium?[0x22675f,0xb0603c,0x3b726b][i]:i===1?0x915538:0x69372a;
      const w=(.41+i*.369)*s;
      this.b(col,u,y+i*.173*s,v+.109*s*i,w,.139*s,.249*s);
      this.b(col,u,y+(i+.39)*.173*s,v+.123*s*i,.154*s,.161*s,(.327+i*.376)*s);
      if(premium)for(const sign of [-1,1]){
        const x=u+sign*w*.395;
        this.b(0xe1b662,x,y+(i+.522)*.173*s,v+.113*i*s,.121*s,.103*s,.136*s,k.brass,false);
      }
    }
    if(premium)this.b(0xbd942f,u,y+.21*s,v+.451*s,.087*s,.076*s,.11*s,k.brass,false);
  }
  roof(u:number,y:number,v:number,width:number,height:number,depth:number,detail=1,shade=0x516070){
    const k=this.k,cen=this.at(u,y,v);
    const h=height,w=width,d=depth;
    for(const sign of [-1,1]){
      k.at('歇山屋面',k.roofs[sign===1?1:0],k.tiles,shade,...cen,w,h,d,this.q,detail>0);
      k.at('山墙屋面',k.roofs[2],k.tiles,shade,...cen,w,h,d,rot(this.yaw+(sign===1?0:PI)),detail>0);
    }
    this.b(0x35363c,u,y+.135,v,w*.873,.395,d*.77,k.flat,detail>0);
    this.b(0x29292b,u,y+h,v,w*.587,.169,.184,k.flat,detail>0);
    const tail=(p:number,s:number):XYZ=>[u+(w*.267+p*w*.052)*s,y+h*(1+.192*p*p),v];
    for(const sign of [-1,1]){
      for(let i=0;i<(detail?4:1);i++){
        const m=detail?4:1;
        this.line(tail(i/m,sign),tail((i+1)/m,sign),.121,0x36373a);
      }
      if(!detail)continue;
      if(detail>1){
        this.b(0x505655,u+w*.29*sign,y+h+.081,v,.17,.287,.136,k.flat,false);
        this.line(tail(.953,sign),[u+w*.328*sign,y+h*1.271,v],.057,0xc4a061);
      }
      const map=(a:number,b:number):XYZ=>{
        const [i,j,l]=slope(a,b,sign);return [u+i*w,y+j*h,v+l*d];
      };
      for(let i=0;i<16;i++){
        const p=map(i/16,1),q=map((i+1)/16,1);
        this.line(p,q,.096,0x333843);
        p[1]-=.115;q[1]-=.115;this.line(p,q,.083,0x5c3325);
        p[1]-=.067;q[1]-=.067;this.line(p,q,.025,detail>1?0xc49058:0x301e19);
      }
      for(const side of [0,1]){
        for(let j=0;j<8;j++)this.line(map(side,j/8),map(side,(j+1)/8),.083,0x393e43);
        const p=map(side,1);
        this.line(p,[p[0]+(side*2-1)*.218,p[1]+.266,p[2]+sign*.221],.077,0x33373d);
      }
      if(detail>1){
        for(let i=0;i<40;i++){
          const p=map((i+.5)/40,1),q=[...p] as XYZ;
          q[1]-=.058;q[2]+=sign*.169;
          this.line(p,q,.073,0x505261);
          k.at('滴水瓦',k.post,k.flat,0x57413c,...this.at(p[0],p[1]-.205,p[2]-sign*.381),.054,.677,.054,rot(this.yaw,PI/2),false);
        }
      }
    }
  }
}
