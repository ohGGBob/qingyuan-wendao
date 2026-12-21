import * as T from 'three'

/**
 * The customisable chest axis scales are inverted at the neck. A regular
 * Object3D composes scale on the rotated axes, shearing the whole face on
 * a nod or turn. Keep the pivot and local pose, not the torso stretch.
 */
export class PortraitNeck extends T.Bone {
  override updateMatrix(){
    const {matrix,position,quaternion,scale}=this
    matrix.makeRotationFromQuaternion(quaternion)
    const m=matrix.elements
    // Three stores columns consecutively. Multiplying rows compensates the
    // parent scale before rotating: local T·S⁻¹·R (not T·R·S⁻¹).
    m[0]*=scale.x;m[4]*=scale.x;m[8]*=scale.x
    m[1]*=scale.y;m[5]*=scale.y;m[9]*=scale.y
    m[2]*=scale.z;m[6]*=scale.z;m[10]*=scale.z
    matrix.setPosition(position)
    this.matrixWorldNeedsUpdate=true
  }
}
