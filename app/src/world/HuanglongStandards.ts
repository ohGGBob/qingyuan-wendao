import * as T from 'three';
import {createSignalCloth,type SignalYard} from './HuanglongBanners';
import {StoneBatch,type Point} from './HuanglongGeometry';
import type {Collider} from '../types';

type BannerJoint={offset:number;bottom:number;index:number};
// The two colours distinguish the protected courtyard from the exposed road.
// The signal cloth flexes only at the loose edge; the finial and cord remain fixed.
export function buildStandards(root:T.Group,frame:StoneBatch,colliders:Collider[],height:(x:number,z:number)=>number,low:boolean,battleGorge=false){
  const yards:SignalYard[]=[];
  const b=new StoneBatch(),joints:BannerJoint[]=[];
  const specs=[
    [7.83,5.88,6.1,1.34,3.48],
    // The relief party passes under this loose pair at the inner towers.
    [7.32,-3.52,5.48,1.44,3.05],
    [8.52,-18.36,5.13,1.19,3.10],
    [10.4,-26.47,4.64,1.12,2.78],
  ];
  const gold=0xd2a868,black=0x252522,red=0x873a25,bronze=0x937045;
  for(const s of [-1,1])for(const [u,z,h,w,drop] of specs){
    const x=s*u,y=height(x,z);
    colliders.push({box:new T.Box3(new T.Vector3(x-.206,y,z-.206),new T.Vector3(x+.206,y+h,z+.206)),climbable:false});
    frame.pillar(x,y,z,.374,.269,.588,black,6);
    frame.pillar(x,y+.51,z,.285,.304,.077,gold,6);
    frame.pillar(x,y+.57,z,.093,.051,h-.32,red,6);
    frame.pillar(x,y+h+.25,z,.102,.022,.36,gold,5);
    frame.beam([x-s*.14,y+h,z],[x+s*(w+.18),y+h,z],.068,bronze,.074,5);
    for(const t of [.13,w-.13])frame.pillar(x+s*t,y+h-.26,z,.021,.021,.253,black,4);
    const top=y+h-.21;
    if(battleGorge){yards.push({x,z,top,side:s,wide:w,drop});continue}
    joints.push({offset:z,bottom:top-drop,index:joints.length});
    const pt=(a:number,t:number,d=0):Point=>{
      const tail=t>.85?Math.sin(a*Math.PI)*.21*(t-.85)/.15:0;
      return [x+s*(a*w+.11),top-drop*t+tail,z+d];
    };
    const k=z> -8?0x166467:0x914228;
    const n=low?6:9;
    for(let j=0;j<n;j++){
      const t=j/n,v=(j+1)/n;
      for(const [a,c,f] of [[0,.045,gold],[.045,.955,j===n-1?bronze:k],[.955,1,gold]]){
        b.quad(pt(a,t),pt(c,t),pt(c,v),pt(a,v),f,.72+Math.sin(t*5)*.14,.97+Math.sin(v*6)*.18);
      }
    }
    for(const q of [-1,1]){
      const layer=.026*q;
      b.quad(pt(.5,.13,layer),pt(.75,.34,layer),pt(.5,.55,layer),pt(.25,.34,layer),gold);
      b.quad(pt(.5,.18,layer*1.45),pt(.66,.34,layer*1.45),pt(.5,.47,layer*1.45),pt(.34,.34,layer*1.45),k);
      b.tri(pt(.44,.6,layer),pt(.56,.6,layer),pt(.5,.84,layer),gold);
    }
  }
  if(battleGorge)return createSignalCloth(root,yards,low);
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x231003});
  const cloth=b.finish(root,'护阵 · 垂旌',material);
  const p=cloth.geometry.attributes.position as T.BufferAttribute;
  p.setUsage(T.DynamicDrawUsage);
  const base=new Float32Array(p.array);
  const stride=p.count/joints.length;
  cloth.geometry.boundingSphere!.radius+=1;
  return {
    update(t:number){
      for(let i=0;i<p.count;i++){
        const joint=joints[Math.floor(i/stride)];
        const x=base[i*3],y=base[i*3+1],z=base[i*3+2];
        const amount=1-T.MathUtils.smoothstep(y-joint.bottom,0,2.69);
        const a=.27*Math.sin(joint.index+t*1.67+y*1.83)+.12*Math.sin(x*2.46-t*2.27);
        p.setXYZ(i,x+amount*(.22+.38*a),y+amount*.28*a,z+(.38+a)*amount);
      }
      p.needsUpdate=true;
    },
    dispose(){material.dispose();cloth.geometry.dispose();cloth.removeFromParent();}
  };
}
