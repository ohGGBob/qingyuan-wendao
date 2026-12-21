import * as T from 'three';

export type SignalYard={x:number;z:number;top:number;side:number;wide:number;drop:number};

// The pattern lives on the cloth itself. A separate pair of rigid front and back
// crests can cut through the cloth as soon as the wind pushes a crease across it.
function brocade(low:boolean){
 const n=low?64:128,side=2*n,pixels=new Uint8Array(side*side*4);
 const gild=[231,183,95],inks=[[14,89,92],[139,49,27]],rim=[[48,144,135],[207,92,43]];
 const {abs,sin,cos,max,min}=Math;
 for(let panel=0;panel<2;panel++){
  const base=inks[panel],light=rim[panel];
  for(let row=0;row<side;row++)for(let col=0;col<n;col++){
   // Leave a gutter around the gold edge so mip sampling stays inside this panel.
   const u=T.MathUtils.clamp((col+.5-n/32)/(n*15/16),0,1),v=(row+.5)/side;
   const x=abs(u-.5)*2,diamond=x/.53+abs(v-.345)/.202;
   const bar=x>.89&&x<.97||v>.948&&v<.964||v>.034&&v<.051;
   const line=x>.843&&x<.867||v>.919&&v<.929;
   const crown=diamond<=1&&diamond>=.79||diamond<.38||abs(x-.20)+abs(v-.34)*3.6<.066;
   const point=v>.54&&v<.84&&x<max(.019,.144-abs(v-.635)*.78);
   const wing=v>.575&&v<.79&&abs(x+.73*(v-.576)-.26)<.023;
   const knot=x<.058&&v>.069&&v<.15||x<.043&&v>.836&&v<.877;
   const finial=x>.60&&x<.82&&(abs(v-.095-.38*(.82-x))<.009||abs(v-.877+.53*(.82-x))<.009);
   const interlace=cos(32*x-10*sin(v*8))*cos(45*v+3*x);
   const cloth=.97+.047*interlace+.08*sin(9*u+2.4*v)+.048*cos(v*6.4-2*x);
   const fleck=.034*cos(3.02*col-1.6*row)+.027*sin(2.2*row+col);
   const gold=bar||crown||point||knot||wing||finial;
   const border=line||x>.975||v>.969||abs(diamond-1.085)<.025;
   const tone=gold?gild:border?light:base;
   const shade=(gold?.94+.09*cos(2.8*x-4*v):cloth)+fleck;
   const k=(row*side+panel*n+col)*4;
   pixels[k]=min(255,tone[0]*shade);pixels[k+1]=min(255,tone[1]*shade);
   pixels[k+2]=min(255,tone[2]*shade);pixels[k+3]=255;
  }
 }
 const map=new T.DataTexture(pixels,side,side);
 map.name='黄龙山 · 内青外赭双面织锦';
 map.colorSpace=T.SRGBColorSpace;
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}

// One indexed, double-sided grid in both budgets. The top edge sits on the
// existing ties; the bottom hem forks in geometry rather than via alpha cut.
export function createSignalCloth(root:T.Group,yards:SignalYard[],low:boolean){
 const rows=low?6:10,cols=4,stride=(rows+1)*(cols+1),vertices=stride*yards.length;
 const g=new T.BufferGeometry(),indices:number[]=[];
 const p=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage);
 const uv=new T.BufferAttribute(new Float32Array(vertices*2),2);
 const base=new Float32Array(vertices*3);
 yards.forEach(({x,z,top,side,wide,drop},i)=>{
  const hue=z>-8?0:1;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
   const u=k/cols,v=j/rows,id=i*stride+j*(cols+1)+k;
   const fork=v*v*.226*(1-Math.abs(2*u-1));
   const bend=Math.sin(u*Math.PI*3+.24*i)*.031;
   base[id*3]=x+side*(.11+u*wide);
   base[id*3+1]=top-v*drop+fork;
   base[id*3+2]=z+bend*T.MathUtils.smoothstep(v,0,.26);
   uv.setXY(id,(hue+1/32+u*15/16)/2,v);
   if(j<rows&&k<cols)indices.push(id,id+1,id+cols+2,id,id+cols+2,id+cols+1);
  }
 });
 p.array.set(base);
 g.setAttribute('position',p);g.setAttribute('uv',uv);g.setIndex(indices);
 g.computeVertexNormals();g.computeBoundingSphere();
 (g.attributes.normal as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
 g.boundingSphere!.radius+=1;
 const map=brocade(low);
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,map,emissive:0x170b05,emissiveIntensity:.68});
 const cloth=new T.Mesh(g,material);
 cloth.name='护阵 · 垂旌';cloth.receiveShadow=true;root.add(cloth);
 return {
  update(clock:number){
   for(let i=0;i<yards.length;i++){
    const a=clock*2.16+yards[i].z*.26+.57*yards[i].side;
    const gust=.085*Math.sin(.36*a+1.7*i);
    for(let j=1;j<=rows;j++){
     const v=j/rows,weight=v*(.52+.48*v);
     const billow=.38+gust+.129*Math.sin(a-4*v);
     const sway=weight*(.11+.080*Math.sin(a*.67-2.1*v));
     for(let k=0;k<=cols;k++){
      const id=i*stride+j*(cols+1)+k,b=id*3;
      const curl=.045*Math.sin(k*1.22-2.4*v+a*.81);
      // Solve each hanging warp down from the pinned crossbar. Air lift
      // is the vertical distance left after the lateral bend, not stretch.
      const up=id-cols-1,axis=up*3;
      const x=base[b]+sway,z=base[b+2]+weight*(billow+curl);
      const dy=base[axis+1]-base[b+1],dz=base[axis+2]-base[b+2];
      const dx2=x-p.getX(up),dz2=z-p.getZ(up);
      const drop=Math.sqrt(Math.max(0,dy*dy+dz*dz-dx2*dx2-dz2*dz2));
      p.setXYZ(id,x,p.getY(up)-drop,z);
     }
    }
   }
   p.needsUpdate=true;
   // Refresh in place; the interpolated normals must move with the weave.
   g.computeVertexNormals();
  },
  dispose(){map.dispose();material.dispose();g.dispose();cloth.removeFromParent();}
 };
}
