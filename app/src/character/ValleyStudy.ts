import type {FaceAnchor, Landmark} from './PortraitAnatomy'
const pad=(center:Landmark,radii:Landmark,delta:Landmark):FaceAnchor=>({center,radii,delta})
// Local support for the selected protagonist only, in the common additive
// rest frame. Do not replace any saved face or alter another performer's rig.
export const valleyStudy:readonly FaceAnchor[]=[
  // Preserve the malar shelf. Soften the sudden break from the eyelid to
  // the cheek, and roll the mandible into the narrow neck rather than
  // trimming away the tip of the chin.
  pad([40,-27,-79],[24,23,32],[-.34,-.06,.64]),
  pad([50,-59,-62],[16,20,34],[2.12,.25,-1.54]),
  pad([24,-62,-83],[27,18,27],[.29,.1,-1.04]),
  pad([35,-95,-68],[17,17,24],[-3.87,1.36,2.56]),
  pad([50,-85,-36],[18,17,32],[-.71,.56,.09]),
  pad([0,-94,-90],[24,15,27],[0,.61,1.71]),
  pad([0,-108,-78],[27,13,26],[0,.37,.35]),
  pad([0,-82,-91],[17,6.8,26],[0,-.21,-1.18]),
  pad([36,-105,-42],[19,19,27],[.46,-.66,.13]),
  pad([0,-116,-60],[24,12,17],[0,1.82,1.23]),

  pad([54,-74,-51],[13,19,24],[-.51,.4,.73]),
  pad([23,-95,-77],[12,12,15],[1.32,.08,-.97]),
  pad([25,-30,-90],[13,22,19],[.13,.07,-1.29]),
  pad([28,-54,-85],[15,12,20],[.08,-.53,1.72]),

  // Tighter nasion; two soft alar cartilages slope away from the domes.
  // Leave subtle negative space at the alar notch. The philtral columns
  // join the vermilion well below the nose rather than forming a beak.
  pad([0,-15,-92],[16,13,27],[0,.02,1.46]),
  pad([0,-29,-92],[12,9,26],[0,.12,.37]),
  pad([0,-40,-92],[10.7,9.7,22],[0,.36,1.42]),
  pad([4.1,-43.2,-92],[5.63,5.61,23],[.12,-.28,-1.5]),
  pad([8.4,-44.7,-92],[3.48,5.16,23],[.37,-.28,4.04]),
  pad([12.48,-45.9,-91],[3.83,4.67,21],[-.26,-.46,-2.2]),
  pad([16.2,-48.8,-92],[3.23,5.83,19],[-.49,.15,-.23]),
  pad([8.02,-50.92,-92],[3.29,2.29,19],[.12,.12,3.08]),
  pad([6.2,-51.3,-92],[3.18,3.8,21],[-.18,-.14,-.56]),
  pad([0,-52.91,-92],[5.22,4.09,22],[0,.23,2.19]),
  pad([0,-57.5,-92],[13,6.12,22],[0,.05,-.48]),
  pad([4.2,-60,-92],[3.8,5.3,17],[.23,.12,.55]),
  pad([0,-60,-92],[3.3,5.7,17],[0,.01,-.51]),
  pad([8.11,-39.6,-92],[3.33,4.64,21],[.15,.15,.97]),
  pad([12.88,-52.56,-92],[3.71,2.08,22],[.04,.16,.81]),
  pad([17.85,-43.13,-89],[2.18,5.04,21],[-.23,.14,.48]),
  pad([0,-68.2,-90],[18,7,24],[0,-.12,-.74]),
  pad([16,-69.5,-88],[12,11,22],[-1.21,-.33,-.84]),
  pad([0,-74,-92],[16,4.8,21],[0,-.06,.61]),

  // Eyelid rests a little lower over the globe. The nasojugal trough
  // beneath it is shallow and sits below a small, rounded pretarsal fold.
  pad([33,-7.9,-88],[22,10,25],[.1,.02,-.48]),
  pad([34,-15.3,-85],[16,3.9,28],[.04,-.07,-.81]),
  pad([33,-20.8,-86],[16,4.6,27],[.01,-.15,.26]),
  pad([30,2.1,-90],[21,8.4,27],[.14,.51,1.54])
]
