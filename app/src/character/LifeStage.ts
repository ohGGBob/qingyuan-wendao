import {woven} from './PortraitMaterials'

// Story presentation only. Never part of FaceParams, nor read from storage.
export type LifeStage='boy'|'apprentice'|'journey'
export const wardrobe={
  apprentice:{
    body:['#648b82','#304946','#dcd7b6','#87a498','#ac845b'],sleeve:'#81a59a',stitch:1
  },
  journey:{
    body:['#264e4a','#152b2e','#b9bd9f','#52786e','#9c7650'],sleeve:'#2e5854',stitch:2
  }
}

/** A woven cuff on the actual deformed sleeve, not a rigid wrist accessory.
 * 0 leaves the original silk untouched; 1 shows a sprig, 2 a twinned chevron.
 * Coordinates are arm-local metres. Fade threads smaller than a screen pixel.
 */
export function sleeveWeave(){
  const cloth=woven('#387468'),finish=cloth.onBeforeCompile,stitch={value:0}
  cloth.name='袖缘 · 药草与行纹'
  cloth.customProgramCacheKey=()=> 'qy-cuff-1'
  cloth.onBeforeCompile=(s,r)=>{
    finish.call(cloth,s,r)
    s.uniforms.qyThread=stitch
    s.vertexShader='varying vec2 qyCuff;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nqyCuff=uv;')
    s.fragmentShader=/* glsl */`
      varying vec2 qyCuff; uniform float qyThread;
      float stitchLine(vec2 p,vec2 a,vec2 b){
        vec2 pa=p-a,ba=b-a;
        return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));
      }
    `+s.fragmentShader.replace('#include <opaque_fragment>',/* glsl */`
      vec2 q=vec2((abs(qyCuff.x-.5)-.315)*.483,(qyCuff.y-.202)*.622);
      float aa=max(.0005,max(fwidth(q.x),fwidth(q.y)));
      if(qyThread>.5 && aa<.014){
        float warpLine=q.y+.0035*sin(qyCuff.x*12.566);
        float trim=abs(abs(warpLine+.022)-.007);
        float detail=1.;
        if(qyThread<1.5){
          // A stitched leaf over a forked stem.
          detail=stitchLine(q,vec2(-.006,-.007),vec2(.007,.052));
          detail=min(detail,stitchLine(q,vec2(.000,.019),vec2(.016,.033)));
          detail=min(detail,stitchLine(q,vec2(-.002,.010),vec2(-.020,.026)));
          vec2 tip=q-vec2(.004,.040);
          tip.x-=tip.y*.24;
          detail=min(detail,abs(length(tip*vec2(1.,.44))-.006));
        }else{
          detail=stitchLine(vec2(abs(q.x),q.y),vec2(0.,-.008),vec2(.027,.016));
          detail=min(detail,stitchLine(vec2(abs(q.x),q.y),vec2(0.,.004),vec2(.023,.024)));
        }
        float thread=(1.-smoothstep(.0012,.0018+aa,min(trim,detail)))*(1.-smoothstep(.002,.014,aa));
        vec3 dye=mix(vec3(.306,.406,.292),vec3(.28,.217,.103),step(1.5,qyThread));
        outgoingLight=mix(outgoingLight,dye+.32*outgoingLight,thread*.72);
      }
      #include <opaque_fragment>`)
  }
  return {cloth,stitch}
}

