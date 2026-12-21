import * as T from 'three';
import {Atelier,PI,cos,sin,rot,texture,seedGenerator,type XYZ} from './CanonAtelier';
export function lightWind(a:Atelier,flues:XYZ[]){
 const {rnd,terrain}=a;
 a.district='谷风';
 // A handful of paired triangles for each distant swallow, bending at the
 // shoulder instead of oscillating the whole silhouette.
 const bird=new T.BufferGeometry();
 bird.setAttribute('position',new T.Float32BufferAttribute([
   0,0,-.26,-.065,.041,.095,.065,.041,.095,-.128,0,.287,.128,0,.287,
   -.338,.11,-.142,.338,.11,-.142,-.60,.052,-.04,.60,.052,-.04
 ],3));
 bird.setIndex([0,1,2,1,3,2,1,4,2,0,5,1,5,7,1,0,2,6,2,8,6]);
 const plumage=new T.MeshBasicMaterial({color:0x382f30,side:T.DoubleSide});
 plumage.onBeforeCompile=s=>{
   s.uniforms.time=a.time;
   s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float tick=instanceMatrix[3].x;
     float p=sin(time*10.3+tick*7.);
     transformed.y+=(p*.45+.13)*smoothstep(.08,.60,abs(transformed.x))*(.45+.55*smoothstep(.16,.87,cos(time*.97+tick)));
   `).replace('#include <project_vertex>',`
     vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
     float phase=time*.177+mvPosition.z*.16;
     mvPosition.x+=sin(phase)*36.;
     mvPosition.z+=cos(phase)*18.;
     mvPosition.y+=sin(phase*2.)*2.7;
     mvPosition=modelViewMatrix*mvPosition;
     gl_Position=projectionMatrix*mvPosition;
   `);
 };
 bird.userData.motionExtent=42;
 for(const [x,z,y] of [[-155,626,38],[-112,596,41],[11,528,60]]){
   for(let j=0;j<6;j++){
     const h=rnd(.46,1.12);
     a.at('归燕',bird,plumage,0xffffff,x+rnd(-5,4),y+rnd(-2,2.4),z+rnd(-2,2.4),h,h,h,rot(rnd(-1.0,-.6)),false);
   }
 }
 const puff=texture(96,96,c=>{
   const g=c.createRadialGradient(48,48,2,48,48,48);
   g.addColorStop(0,'#ffffffb0');g.addColorStop(.4,'#ffffff72');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,96,96);
 });
 const smoke=new T.MeshBasicMaterial({color:0xffe6c0,map:puff,transparent:true,opacity:.19,depthWrite:false});
 smoke.onBeforeCompile=s=>{
   s.uniforms.time=a.time;
   s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <project_vertex>',`
     float f=fract(instanceMatrix[0].x+time*.178);
     vec3 p=instanceMatrix[3].xyz;
     float phase=p.x*2.5+f*7.+time*.6;
     p.y+=f*4.4;
     p.x+=f*(2.23+.64*sin(phase));
     p.z+=f*(.56+.34*cos(phase));
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     mvPosition.xy+=position.xy*(.34+2.38*f)*(1.-smoothstep(.68,1.,f));
     gl_Position=projectionMatrix*mvPosition;
   `);
 };
 a.every((_t,n)=>{smoke.opacity=.155-.112*n});
 const quad=new T.PlaneGeometry(1,1);quad.userData.motionExtent=7;
 for(const [x,y,z] of flues)for(let j=0;j<14;j++)a.at('炊烟',quad,smoke,0xffffff,x,y,z,(j+.33)/14,1,1,rot(),false,109);
 // A bent and folded leaf instead of a glowing point. The central ridge
 // catches a thin highlight during the half-turn into the sun.
 const leaf=new T.BufferGeometry();
 leaf.setAttribute('position',new T.Float32BufferAttribute([
    -1,.09,.01,-.63,.01,-.32,-.12,.02,-.72,.53,.06,-.46,1,.22,-.21,
    .39,.02,.33,-.018,-.07,.55,-.6,-.09,.36,-.16,.095,-.05
 ],3));
 const shades=[.60,.94,1.08,1.18,1.26,.78,.84,.78,1.18];
 leaf.setAttribute('color',new T.Float32BufferAttribute(shades.flatMap(c=>[c,c,c]),3));
 const fan:number[]=[];
 for(let j=0;j<8;j++)fan.push(j,8,(j+1)%8);
 leaf.setIndex(fan);leaf.computeVertexNormals();leaf.userData.motionExtent=9;
 const paper=new T.MeshBasicMaterial({color:0xffd497,side:T.DoubleSide,vertexColors:true});
 paper.onBeforeCompile=s=>{
   s.uniforms.wind=a.time;
   s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <project_vertex>',`
     float id=instanceMatrix[3].x*3.63+instanceMatrix[3].z*.26;
     float fall=fract(wind*(.093+.019*sin(id))+id);
     float angle=wind*(1.72+.58*cos(id))+id;
     float sn=sin(angle),cs=cos(angle);
     vec3 twist=transformed;
     twist.xy=mat2(cs,sn,-sn,cs)*twist.xy;
     twist.zy=mat2(cs,sn,-sn,cs)*twist.zy;
     twist*=smoothstep(0.,.075,fall)*(1.-smoothstep(.91,1.,fall));
     vec4 mvPosition=instanceMatrix*vec4(twist,1.);
     mvPosition.y+=5.1*(1.-fall)+.137*cos(id+fall*11.);
     mvPosition.x+=fall*3.33+.77*sin(id+8.*fall);
     mvPosition.z+=.91*sin(id*2.+fall*11.);
     mvPosition=modelViewMatrix*mvPosition;
     gl_Position=projectionMatrix*mvPosition;
   `);
 };
 const litter=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const fall=seedGenerator(4431139);
 const colors=[0xd0843d,0x9e552a,0xd4a74f,0xab723d,0xd4a04d,0xeb9643];
 const floater=[0xffc074,0xffc96e,0xffe198,0xf69959];
 a.every((_t,n)=>paper.color.setRGB(1.1-n*.8,.78-n*.52,.52-n*.19));
 for(const [x,z,h] of [[-157,684,7.7],[-151,688,5.8],[-154,672,3],[-116,660,5.6],[-94,651,6.8],[-43,637,5.4],[-16,609,4.76],[27,562,3.82],[60,551,4.1]]){
   for(let j=0;j<25;j++){
     const u=x+rnd(-3.1,2),v=z+rnd(-3.4,3.4),d=rnd(.027,.072);
     a.at('落叶',leaf,paper,floater[j%4],u,terrain(u,v),v,d,d*.72,d*.68,rot(rnd(0,PI),j),false,65);
   }
   // Traces gather on the leeward verge, clear of the centre of travel.
   for(let i=0;i<17;i++){
     const groupX=x+fall(-.42,.92)*h,groupZ=z+fall(-.74,.74)*h;
     for(let k=0;k<6;k++){
       const u=groupX+fall(-.61,.61),v=groupZ+fall(-.51,.51),d=fall(.029,.072);
       const dx=terrain(u+.33,v)-terrain(u-.33,v),dz=terrain(u,v+.33)-terrain(u,v-.33);
       const turn=fall(0,2*PI);
       const tilt=-Math.atan((sin(turn)*dx+cos(turn)*dz)/.66);
       const roll=Math.atan((cos(turn)*dx-sin(turn)*dz)/.66);
       a.at('散金',leaf,litter,colors[k%colors.length],u,terrain(u,v)+.018,v,d,d*.42,d*.68,rot(turn,tilt,roll),false,44);
     }
   }
 }
}
