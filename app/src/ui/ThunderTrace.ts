import type { WingTrace } from '../combat/ThunderWings'

/** Paint an already travelled segment on the existing north-up compass.
 * Hollow cool departure, outlined warm landing. No re-centering, new card,
 * world geometry, predicted landing point, map pin or animation. */
export function paintThunderTrace(c:CanvasRenderingContext2D,t:WingTrace,x0:number,y0:number,k:number,size:number){
  if(!(t.metres>0)||!Number.isFinite(t.startX+t.landX+t.startZ+t.landZ+t.metres+x0+y0+k))return
  const sx=x0+t.startX*k,sy=y0+t.startZ*k,lx=x0+t.landX*k,ly=y0+t.landZ*k
  const center=size*.5,edge=center-4
  const startOnSheet=Math.hypot(sx-center,sy-center)<edge-7
  const landingOnSheet=Math.hypot(lx-center,ly-center)<edge-19
  if(!startOnSheet&&!landingOnSheet)return // no clamped icons at the rim
  c.save()
  c.lineCap='round';c.lineJoin='round'
  // Clear even on pale relief, without resembling a road or a new waypoint.
  c.beginPath();c.moveTo(sx,sy);c.lineTo(lx,ly)
  c.lineWidth=6;c.strokeStyle='#061f2c';c.stroke()
  c.lineWidth=2.8;c.strokeStyle='#b7eeed';c.setLineDash([5,4]);c.stroke();c.setLineDash([])
  if(startOnSheet){
    c.beginPath();c.arc(sx,sy,5,0,Math.PI*2)
    c.lineWidth=4;c.strokeStyle='#062433';c.stroke();c.fillStyle='#133b48';c.fill()
    c.lineWidth=2.2;c.strokeStyle='#b7eeed';c.stroke()
  }
  // The arrival seal stays at the accepted landing. Its hollow center
  // leaves the compass's player triangle visible until the player moves.
  // Two separated landing brackets leave the whole travel axis open,
  // so the departure survives even when the player stops 8.8 m away.
  if(landingOnSheet){
    const heading=Math.atan2(ly-sy,lx-sx),r=18
    c.beginPath()
    for(const side of [-1,1]){
      const a=heading+side*Math.PI*.5-.65
      c.moveTo(lx+Math.cos(a)*r,ly+Math.sin(a)*r)
      c.arc(lx,ly,r,a,a+1.30)
    }
    c.lineWidth=5;c.strokeStyle='#11232d';c.stroke()
    c.lineWidth=2.9;c.strokeStyle=t.short?'#ecc17d':'#fff3b8';c.stroke()
  }
  // Caption is inside the compass, never above a scene objective or a key.
  // It measures the fixed horizontal segment, not current distance to it.
  const label=t.metres.toFixed(1)+' m'
  const y=size-37
  c.font='700 29px sans-serif';c.textAlign='center';c.textBaseline='middle'
  const half=Math.max(59,c.measureText(label).width*.5+10),cx=size*.5
  c.fillStyle='#0b2534ed';c.strokeStyle='#5b9a9ab5';c.lineWidth=1.3
  c.beginPath();c.roundRect(cx-half,y-17,half*2,34,12);c.fill();c.stroke()
  c.fillStyle='#edf6eb';c.fillText(label,cx,y+1)
  c.restore()
}
