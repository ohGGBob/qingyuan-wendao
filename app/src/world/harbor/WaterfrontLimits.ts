import * as T from 'three';
import {HarborKit,EMBANKMENT as H,WALL_Z,PI,min,max,abs,rot,type XYZ} from './HarborKit';
import {lantern} from './Quay';

/** These are the boundaries of this small playable quay, not the city limits.
 * East and north doors are independent of story/route state, so extending the
 * district later only needs to move the matching leaf, collider and dry guard. */
export const limits={west:-14.8,east:23.1,north:-33.7};
export function closeSideStreets(k:HarborKit) {
  // Stores stand on either side of the lane. Continue the wall to the arch,
  // rather than leaving a knee-wide gap into the back of the facade set.
  function wall(x:number,z:number,w:number,d:number){
    k.box(0x977f5f,x,H+1.63,z,w,3.26,d,undefined,k.stone);
    k.box(0x72665d,x,H+.32,z,w+.044,.64,d+.031);
    k.box(0x4a3830,x,H+3.18,z,w+.09,.139,d+.07);
    k.box(0x434651,x,H+3.36,z,w+.321,.227,d+.262);
    k.solid(x,H-.23,z,w,3.72,d);
  }
  wall(-2.48,-28.17,.361,11.915);wall(2.68,-28.17,.364,11.915);
  wall(-10.73,-18.37,17.15,.233);wall(13.83,-18.629,22.58,.288);
  // The narrow end of the lane has shallow recessed light wells and stone
  // skirting; keep them inside the collision margin so the lane stays clear.
  for(const side of [-1,1]){
    const inner=side<0?-2.2995:2.498;
    for(let n=0;n<10;n++){
      const z=-22.899-n*1.173;
      k.box(n%2?0x88796c:0x917e70,inner-side*.023,H+.298,z,.082,.579,1.163,undefined,k.stone,false);
    }
    for(let n=0;n<5;n++){
      const z=-23.238-n*2.476;
      k.box(0x79503b,inner-side*.019,H+1.824,z,.129,2.71,.146,undefined,k.plank);
      k.box(0x976347,inner-side*.058,H+3.021,z,.156,.167,.364);
    }
    for(const z of [-27.021,-31.932]){
      const x=inner-side*.047;
      k.box(0x433025,x,H+1.903,z,.066,1.305,1.638);
      k.box(0x865834,x-side*.043,H+1.903,z,.024,1.119,1.406,undefined,k.lattice,false);
      for(let i=-4;i<=4;i++)
        k.box(0x55382c,x-side*.066,H+1.903,z+.174*i,.052,1.144,i%2?.027:.057);
      for(const h of [1.296,1.564,2.242,2.508])
        k.box(0x704832,x-side*.073,H+h,z,.076,.047,1.477);
      k.box(0x957865,x-side*.064,H+1.24,z,.159,.131,1.73,undefined,k.stone);
    }
  }
  const ring=new T.TorusGeometry(1,.127,5,16);
  function gate(cx:number,cz:number,yaw:number,w:number){
    const a=Math.cos(yaw),b=Math.sin(yaw),q=rot(yaw);
    const at=(x:number,y:number,z:number):XYZ=>[cx+x*a+z*b,H+y,cz-x*b+z*a];
    const plank=(c:number,x:number,y:number,z:number,width:number,h:number,d:number)=>k.box(c,...at(x,y,z),width,h,d,q,k.plank);
    // An opaque backing layer keeps the narrow timber seams from exposing
    // the bright sky through the closed leaves when viewed from the boat.
    k.box(0x281f1b,...at(0,1.71,-.135),w,3.436,.181,q);
    const count=24;
    for(let j=0;j<count;j++){
      const u=w*((j+.5)/count-.5);
      plank(j%4===1?0x705239:0x644535,u,1.686,0,w/count-.011,3.362,.174);
    }
    for(const sign of [-1,1]){
      const edge=sign*(w*.5-.12);
      plank(0x443027,edge,1.8,0,.311,3.6,.51);
      const pier=sign*(w*.5-.251);
      k.box(0x927867,...at(pier,1.718,0),.408,3.497,.699,q,k.stone);
      for(const level of [.231,3.162]){
        k.box(0x645449,...at(pier,level,0),.605,.353,.858,q,k.stone);
        k.box(0xae9883,...at(pier,level+.212,.027),.667,.063,.885,q,k.stone);
      }
      plank(0x372a22,sign*.054,1.687,.101,.077,3.275,.064);
      for(const y of [.624,1.877,2.796]){
        k.box(0x4a403d,...at(edge*.804,y,.163),w*.113,.135,.088,q);
        k.at('门闩',k.paper,k.flat,0x866637,...at(edge*.71,y,.225),.029,.031,.026,undefined,false);
      }
      for(const y of [.43,1.273,2.666])plank(0x4c3226,sign*w*.248,y,.091,w*.49,.12,.165);
      const rosette=at(.201*sign,1.572,.167);
      k.at('铜门环',ring,k.flat,0xbd925a,...at(.201*sign,1.474,.223),.111,.111,.111,q,false);
      k.at('门环座',k.paper,k.flat,0xad804a,...rosette,.084,.084,.084);
      for(let i=0;i<6;i++){
        const u=sign*(i+.35)*w*.0831;
        k.at('门钉',k.paper,k.flat,0xb68b4f,...at(u,2.66,.186),.022,.022,.022,undefined,false);
      }
      // Hang inside the clear width of each door, not at the ends of the
      // gate piers: those sit behind the returns of the brick alley walls.
      const hook=sign*w*.284;
      k.beam(at(hook,3.557,.018),at(hook,3.562,.798),.063,0x7f5a38);
      k.beam(at(hook,3.345,.103),at(hook,3.535,.562),.035,0x61432d);
      k.beam(at(hook,3.562,.66),at(hook,3.173,.66),.015,0xaf8a4d);
      lantern(k,...at(hook,2.917,.66),.913);
      plank(0x855238,edge,3.644,.04,.677,.228,.896);
    }
    k.box(0x887461,...at(0,.079,.356),w,.145,.686,q,k.stone);
    k.box(0x5b3c2f,...at(0,3.37,0),w+.377,.275,.447,q);
    for(let j=-9;j<=9;j++){
      k.box(0x674335,...at(j*w/19,3.645,.232),.093,.143,.72,q);
      if(j%4===0)k.box(0xa36a45,...at(j*w/19,3.522,.251),.212,.108,.473,q);
    }
    for(const sign of [-1,1]){
      const roof=rot(yaw,.438*sign);
      k.box(0x353237,...at(0,3.922,.387*sign),w+.792,.23,.949,roof);
      for(let i=-17;i<=17;i++){
        const u=i*(w+.712)/34;
        k.beam(at(u,4.266,0),at(u,3.86,.828*sign),.055,0x4e4952,false,false);
      }
    }
    k.box(0x272835,...at(0,4.288,0),w+.914,.207,.228,q);
    k.solid(cx,H-.204,cz,abs(a)*w+abs(b)*.385,4.491,abs(b)*w+abs(a)*.385);
  }
  gate(0,limits.north,0,5.69);
  gate(limits.east,-14.614,-PI/2,8.823);
  gate(limits.west,-14.411,PI/2,8.528);

  // Blocks and drooping rope along the quay. The boarding point and stair
  // remain entirely open: jumping into the water is possible and recoverable.
  for(const [a,b] of [[limits.west,-1.71],[1.763,3.91],[8.074,limits.east]]){
    const n=Math.ceil((b-a)/2.65),z=WALL_Z-.21;
    for(let i=0;i<=n;i++){
      const x=a+(b-a)*i/n;
      k.box(0x837572,x,H+.369,z,.254,.763,.269,undefined,k.stone);
      k.box(0xaa9282,x,H+.768,z,.312,.136,.331,undefined,k.stone);
      if(i<n)k.snag([x,H+.636,z],[a+(b-a)*(i+1)/n,H+.636,z],.238,.035,0x89684c);
    }
    k.solid((a+b)/2,H-.21,z,b-a+.21,.852,.181);
  }
}

export function harborRecovery(k:HarborKit,
  floor:(x:number,z:number)=>number,
  splash:(x:number,z:number,amplitude:number)=>void,
  waterLevel:number
){
  const o=k.origin;
  return (position:T.Vector3,velocity?:T.Vector3)=>{
    const x=position.x-o.x,z=position.z-o.z;
    const wetted=position.y<=waterLevel+.042&&floor(x,z)+o.y<waterLevel;
    // A fallback only for tunnelling through geometry at very high velocity:
    // normal exits always meet a physical door or storehouse first.
    const behind=z<WALL_Z&&(
      x<limits.west-.32||x>limits.east+.32||z<limits.north-.34||
      (z<-18.98&&(x< -2.83||x>3.01))
    );
    if(!wetted&&!behind)return false;
    if(wetted)splash(position.x,position.z,1.65);
    let d=Infinity,u=0,v=0;
    const candidate=(a:number,b:number)=>{
      const sq=(x-a)*(x-a)+(z-b)*(z-b);
      if(sq<d){u=a;v=b;d=sq;}
    };
    // Project onto walkable strips, not the spawn and never inside cargo.
    candidate(0,min(.138,max(-9.63,z)));
    candidate(min(limits.east-1,max(limits.west+1,x)),-13.51);
    candidate(0,max(limits.north+1,min(-13.51,z)));
    candidate(5.96,-9.681);
    position.set(o.x+u,o.y+floor(u,v),o.z+v);
    velocity?.set(0,0,0);
    return true;
  };
}
