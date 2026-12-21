import type {Camera,Scene} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {CelWardGeometryBinding} from './CelWardGeometryBinding'
import {installCelWardShaders,type CelWardBrush} from './CelWardShaders'
import {CelWardOutline} from './CelWardOutline'

/** The look is owned by one actor. Scene lighting, animation and save state
 * remain with the caller. Construct after choosing the Han cranial rig. */
export class HanCelLook {
  private readonly field:CelWardGeometryBinding
  private readonly ink:CelWardOutline
  private brush?:CelWardBrush
  constructor(scene:Scene, private readonly actor:CharacterSculptor){
    this.field=new CelWardGeometryBinding(actor.parts.face)
    this.ink=new CelWardOutline(scene,actor)
    this.ink.enabled=false
  }
  sync(camera:Camera,usingLocalModel=false){
    if(usingLocalModel||!this.actor.riverActive){
      this.brush?.setEnabled(false)
      this.field.setEnabled(false)
      this.ink.enabled=false
      return
    }
    this.actor.syncPortrait()
    this.brush??=installCelWardShaders(this.actor.celSurfaces())
    this.brush.setEnabled(true)
    this.field.setEnabled(this.brush.enabled)
    if(this.brush.enabled){
      this.actor.skin.uniforms.celHand.value=this.actor.riverCoat&&this.actor.portrait?.model.visible?1:0
      this.field.sync()
    }
    this.ink.enabled=this.brush.enabled
    this.ink.sync(camera)
  }
  dispose(){
    this.ink.dispose()
    this.field.dispose()
    this.brush?.dispose()
  }
}
