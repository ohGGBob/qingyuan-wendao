// One travelling clock, measured in the game simulation's seconds. The map,
// photo mode and practice menu pause simulation time. No wall clock, no save.
const tau=Math.PI*2;
export const LIGHT_OPTIONS=Object.freeze([
  ['auto','流转'],['day','白昼'],['dusk','薄暮'],['night','夜色'],
]);
const fixed=Object.freeze({day:0,dusk:.62,night:1});
const rise=t=>(1-Math.cos(t*Math.PI))*.5;
const cycle=360;
export function atlasNightAt(seconds){
  if(!Number.isFinite(seconds))return 0;
  const t=((seconds%cycle)+cycle)%cycle;
  if(t<86||t>=312)return 0;
  if(t<165)return rise((t-86)/79);
  if(t<245)return 1;
  return 1-rise((t-245)/67);
}
export function createAtlasClock(initial='auto'){
  let mode='auto',last=0,epoch=0;
  function value(seconds=last){
    if(Number.isFinite(seconds))last=seconds;
    return mode==='auto'?atlasNightAt(last-epoch):fixed[mode];
  }
  function set(name){
    if(name===mode||!LIGHT_OPTIONS.some(([key])=>key===name))return;
    if(name==='auto'){
      // Resume at the chosen level, rather than jumping to an arbitrary
      // moment on a hidden timer when returning from a night photo.
      const offset=mode==='day'?0:mode==='night'?165:
        86+(2*Math.acos(1-2*fixed[mode])/tau)*79;
      epoch=last-offset;
    }
    mode=name;
  }
  set(initial);
  return {set,value,get mode(){return mode;},get phase(){
    const level=value(),phase=(((last-epoch)%cycle)+cycle)%cycle;
    return level<.14?'昼':level>=.84?'夜':mode==='auto'&&phase>=245?'晓':'暮';
  }};
}
