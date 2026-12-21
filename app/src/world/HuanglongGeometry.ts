import * as T from 'three';

export type Point=[number,number,number];
const {PI,cos,sin}=Math;
const tau=2*PI;

// Static colour batches keep the skyline and all of its roof brackets from
// creating one draw per block. Numeric colours are sRGB; brightness is linear.
export class StoneBatch {
  private points:number[]=[];
  private shades:number[]=[];
  private colors=new Map<number,T.Color>();
  private emit(p:Point,hex:number,strength:number){
    let c=this.colors.get(hex);
    if(!c){c=new T.Color(hex);this.colors.set(hex,c);}
    this.points.push(p[0],p[1],p[2]);
    this.shades.push(c.r*strength,c.g*strength,c.b*strength);
  }
  tri(a:Point,b:Point,c:Point,k:number,l=1,m=l,n=l){
    this.emit(a,k,l);this.emit(b,k,m);this.emit(c,k,n);
  }
  quad(a:Point,b:Point,c:Point,d:Point,k:number,l=1,h=l){
    this.tri(a,b,c,k,l,l,h);
    this.tri(a,c,d,k,l,h,h);
  }
  box(x:number,y:number,z:number,width:number,height:number,depth:number,k:number,intensity=1){
    const u=width/2,v=height/2,w=depth/2;
    const a:Point=[x-u,y-v,z-w],b:Point=[x+u,y-v,z-w],c:Point=[x+u,y-v,z+w],d:Point=[x-u,y-v,z+w];
    const e:Point=[x-u,y+v,z-w],f:Point=[x+u,y+v,z-w],g:Point=[x+u,y+v,z+w],h:Point=[x-u,y+v,z+w];
    const q=intensity*.75;
    this.quad(a,d,h,e,k,q,intensity);this.quad(c,b,f,g,k,q,intensity);
    this.quad(b,a,e,f,k,q,intensity);this.quad(d,c,g,h,k,q,intensity);
    this.quad(e,h,g,f,k,intensity*1.12);this.quad(a,b,c,d,k,q*.76);
  }
  pillar(x:number,y:number,z:number,r:number,t:number,height:number,k:number,n=8,cap=true){
    const p=(i:number,w:number,h:number):Point=>[x+w*cos(tau*i/n),h,z+w*sin(tau*i/n)];
    for(let i=0;i<n;i++){
      const a=p(i,r,y),b=p(i+1,r,y),d=p(i,t,y+height),c=p(i+1,t,y+height);
      if(t>0)this.quad(b,a,d,c,k,.69,1.15);
      else this.tri(b,a,d,k,.69,.69,1.16);
      if(cap&&t>0)this.tri([x,y+height,z],c,d,k,1.15);
    }
  }
  beam(a:Point,b:Point,r:number,k:number,t=r,n=5){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const dir=end.clone().sub(start).normalize();
    const u=dir.clone().cross(Math.abs(dir.y)>.93?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const v=dir.clone().cross(u);
    const pt=(i:number,w:number,c:T.Vector3):Point=>{
      const theta=i*tau/n;
      return c.clone().addScaledVector(u,w*cos(theta)).addScaledVector(v,w*sin(theta)).toArray();
    };
    for(let i=0;i<n;i++){
      const m=pt(i,r,start),p=pt(i+1,r,start);
      if(t>0)this.quad(m,p,pt(i+1,t,end),pt(i,t,end),k,.82,1.13);
      else this.tri(m,p,b,k,.8,.8,1.16);
    }
  }
  // A ring made of short arcs can also draw broken filigree without decals.
  ring(x:number,y:number,z:number,r:number,width:number,k:number,n=32,start=0,end=tau){
    const p=(i:number,d:number):Point=>[x+cos(start+(end-start)*i/n)*d,y,z+sin(start+(end-start)*i/n)*d];
    for(let i=0;i<n;i++)this.quad(p(i,r),p(i+1,r),p(i+1,r+width),p(i,r+width),k,.85,1.25);
  }
  finish(parent:T.Group,name:string,shade:T.Material,cast=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.shades,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,shade);
    m.name=name;m.receiveShadow=true;m.castShadow=cast;
    parent.add(m);
    this.points=[];this.shades=[];this.colors.clear();
    return m;
  }
}

export function seeded(n:number){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
