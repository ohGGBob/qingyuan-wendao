import * as T from 'three';
import {seeded} from './HuanglongGeometry';

// Low-frequency water stains, fine stone flecks and hairline veins. One
// complete mip chain; no canvas, images or dependent downloads at boot.
export function ridgePatina(low:boolean){
  const n=low?128:256,rnd=seeded(72621),data=new Uint8Array(n*n*4);
  const noise=new Float32Array(n*n);
  let weight=1,sum=0;
  for(let k=4;k<=n;k*=2){
    const points=Float32Array.from({length:k*k},rnd);
    for(let y=0;y<n;y++){
      const fy=y*k/n,j=fy|0,v=fy-j,b=v*v*(3-2*v);
      for(let x=0;x<n;x++){
        const fx=x*k/n,i=fx|0,u=fx-i,a=u*u*(3-2*u);
        const ir=(i+1)%k,jr=(j+1)%k;
        noise[y*n+x]+=weight*((points[j*k+i]*(1-a)+points[j*k+ir]*a)*(1-b)
          +(points[jr*k+i]*(1-a)+points[jr*k+ir]*a)*b);
      }
    }
    sum+=weight;weight*=.71;
  }
  for(let i=0;i<n*n;i++){
    const t=noise[i]/sum;
    const vein=Math.exp(-Math.abs(t-.513)*256)*.14;
    const p=186+t*62+32*rnd()-vein*255;
    data[i*4]=Math.min(255,p+3);
    data[i*4+1]=Math.min(255,p+1);
    data[i*4+2]=Math.min(255,p-2);
    data[i*4+3]=255;
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
  tex.wrapT=tex.wrapS=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function dressStone(mesh:T.Mesh,size:number){
  const geom=mesh.geometry;
  const v=geom.attributes.position,n=geom.attributes.normal;
  const uv=new Float32Array(2*v.count);
  for(let i=0;i<v.count;i++){
    const ny=Math.abs(n.getY(i)),nx=Math.abs(n.getX(i)),nz=Math.abs(n.getZ(i));
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    uv[2*i]=(nx>ny&&nx>nz?z:x)/size;
    uv[2*i+1]=(ny>=nx&&ny>=nz?z:y)/size;
  }
  geom.setAttribute('uv',new T.BufferAttribute(uv,2));
}
