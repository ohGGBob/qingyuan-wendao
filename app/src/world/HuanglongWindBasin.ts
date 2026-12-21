import {Vector3,MathUtils} from 'three';

// The local lens for the later West Cut encounter. Staging offsets in the
// compact game map, not a distance conversion or a seventh impact site.
export const WIND_BASIN={
 center:[-16.5,31,-22],
 extent:[11.7,17.8,9.7],
 origin:[-20.6,33.3,-24.3],
 han:[-10.9,31.2,-20.3],
 le:[-20.6,31.3,-24.3],
 out:[-24.3,32.1,-19.5],
 swarm:[-10.9,42,-20.3],
 oldShadowTop:[-20.6,33.4932,-24.3],
} as const;
export type WindBasinCue=Readonly<{power:number}>;
type Interval=readonly [lo:number,hi:number];
const ctr=new Vector3(...WIND_BASIN.center),ext=new Vector3(...WIND_BASIN.extent);
const from=new Vector3(...WIND_BASIN.origin).sub(ctr);
export function windBasinPower(cue:WindBasinCue|undefined){
 const n=cue?.power;return typeof n==='number'&&Number.isFinite(n)?MathUtils.clamp(n,0,1):0;
}
type P=Readonly<{x:number;y:number;z:number}>;
const cut=(o:P,d:P,r:number,lo:number,hi:number):Interval=>{
 const a=d.x*d.x+d.y*d.y+d.z*d.z;
 const b=o.x*d.x+o.y*d.y+o.z*d.z,c=o.x*o.x+o.y*o.y+o.z*o.z-r*r;
 const h=b*b-a*c;
 if(h<=0||a<1e-8)return [hi,lo];
 const root=Math.sqrt(h);
 return [Math.max(lo,(-b-root)/a),Math.min(hi,(-b+root)/a)];
};

// CPU counterpart of the shader interval, useful for checking that the
// local gust doesn't touch an old hole or displace the boundary elsewhere.
export function windBasinCut(o:P,d:P,lo:number,hi:number,power:number){
 power=windBasinPower({power});
 if(power<=0||hi<=lo)return 0;
 const eye=new Vector3(o.x,o.y,o.z).sub(ctr).divide(ext),ray=new Vector3(d.x,d.y,d.z).divide(ext);
 const [a,b]=cut(eye,ray,1,lo,hi);
 if(b<=a)return 0;
 const drift=eye.sub(from.clone().multiplyScalar(1-power).divide(ext));
 const r=MathUtils.lerp(.37,1.05,MathUtils.smoothstep(power,.02,.83));
 const [outer0,outer1]=cut(drift,ray,r,a,b),[core0,core1]=cut(drift,ray,r*.81,a,b);
 return power*.972*.5*(Math.max(0,outer1-outer0)+Math.max(0,core1-core0));
}

export function windBasinWeight(p:P,power:number){
 power=windBasinPower({power});
 const e=new Vector3(p.x,p.y,p.z).sub(ctr).divide(ext),limit=1-MathUtils.smoothstep(e.length(),.81,1);
 e.sub(from.clone().multiplyScalar(1-power).divide(ext));
 const reach=MathUtils.lerp(.37,1.05,MathUtils.smoothstep(power,.02,.83));
 return power*limit*(1-MathUtils.smoothstep(e.length(),.81*reach,reach));
}
