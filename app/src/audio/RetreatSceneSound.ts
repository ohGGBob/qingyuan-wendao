import type { LocalScoreCue } from './LocalSceneScore';

export type RetreatSoundPhase = 'stilling' | 'gathering' | 'crossing' | 'manifest' | 'settling' | 'quiet';
export type RetreatSoundCue = LocalScoreCue & Readonly<{ phase?: RetreatSoundPhase; phaseElapsed?: number }>;

type Accent = {
  level: GainNode;
  voices: Set<AudioScheduledSourceNode>;
};
type Voice =
  | readonly ['tone', at: number, from: number, to: number, seconds: number, gain: number, rise: number]
  | readonly ['air', at: number, from: number, to: number, seconds: number, gain: number, rise: number, side: number];

// Original textured sound effects, deliberately not the show's melody or cue sheet.
// The two air layers make convergence audible; the shorter, centered transient
// marks manifestation, then the scene leaves a pocket of silence before the bell.
const textures: Record<RetreatSoundPhase, readonly Voice[]> = {
  stilling: [
    ['air', .01, 437, 221, .81, .073, .18, -.10],
    ['tone', .025, 86, 73, .86, .046, .165],
  ],
  gathering: [
    ['tone', 0, 58, 71, 2.10, .103, .34],
    ['air', .21, 157, 540, 2.22, .158, .42, -.59],
    ['air', .72, 395, 1080, 2.32, .136, .66, .49],
    ['air', 2.18, 721, 2080, 2.55, .132, .75, -.28],
    ['tone', 2.45, 109, 148, 2.64, .076, .58],
    ['air', 3.80, 452, 1620, 2.22, .162, .81, .26],
  ],
  crossing: [['air', .06, 780, 261, .52, .127, .021, -.14]],
  manifest: [
    ['tone', 0, 93, 43, .94, .255, .018],
    ['air', .025, 1267, 290, 1.09, .260, .015, 0],
    ['tone', .045, 298, 293.66, 1.22, .093, .027],
    ['tone', .085, 443, 440, 1.47, .052, .055],
    ['tone', .145, 887, 880, 1.68, .025, .072],
  ],
  settling: [
    ['air', .03, 376, 183, .64, .060, .105, .18],
  ],
  quiet: [
    ['tone', .16, 586, 587.33, 1.30, .045, .044],
    ['tone', .15, 1182, 1174.66, .69, .022, .024],
  ],
};

// Sparse synthetic scene foley. Cues are timed to the authored shot beats,
// not to audio elapsed time, so a slow renderer or paused screen cannot
// fire the emergence before the light breaks the mountain.
const staged: Record<RetreatSoundPhase, readonly Voice[]> = {
  stilling: [
    ['air', .13, 558, 231, 1.35, .079, .21, -.14],
    ['tone', .52, 78, 57, 2.14, .092, .60],
    ['tone', 2.69, 832, 841, 1.56, .033, .038],
    ['air', 4.61, 276, 215, 1.70, .044, .45, .22],
    ['air', 8.73, 437, 398, 2.76, .053, .40, -.29],
  ],
  gathering: [
    ['tone', .09, 48, 55, 3.35, .098, .65],
    ['air', .53, 269, 510, 4.11, .119, .97, -.56],
    ['air', 1.78, 475, 980, 3.38, .141, .82, .61],
    ['air', 4.43, 550, 1650, 3.01, .154, .63, -.36],
    ['air', 7.44, 1120, 365, 1.89, .096, .12, -.64],
    ['tone', 10.90, 57, 51, 2.42, .120, .43],
    ['air', 14.11, 296, 609, .84, .047, .23, -.12],
    ['air', 15.16, 548, 241, 1.36, .066, .26, .09],
    ['air', 16.75, 294, 1780, 3.60, .170, .82, .09],
    ['tone', 17.18, 108, 164, 3.47, .145, .84],
    ['tone', 18.12, 245, 531, 3.56, .072, .97],
    ['air', 20.66, 1410, 2110, 2.91, .077, .72, -.08],
    ['tone', 23.89, 116, 78, 1.96, .067, .55],
  ],
  crossing: [
    ['tone', .075, 141, 99, .93, .091, .042],
    ['air', .16, 1400, 385, .54, .151, .024, -.12],
    ['air', 3.21, 482, 215, 1.47, .047, .35, .21],
    ['air', 5.66, 301, 192, 1.66, .031, .54, -.23],
    ['tone', 7.74, 76, 78, .71, .034, .12],
  ],
  manifest: [
    ['air', 0, 880, 216, .94, .146, .034, 0],
    ['tone', .015, 87, 47, .96, .132, .035],
    // After the collapse, let the look between witnesses land without
    // a musical sting. The distant call begins at horizon, .205 × 32s.
    ['tone', 6.56, 48, 51, 2.98, .237, .48],
    ['air', 6.68, 224, 1210, 3.51, .253, .20, -.37],
    ['air', 7.12, 498, 1537, 3.21, .185, .43, .47],
    ['tone', 9.52, 92.1, 90.5, 4.87, .186, .87],
    ['air', 10.44, 310, 1025, 4.22, .201, .84, -.22],
    ['air', 13.92, 183, 120, .36, .092, .012, -.17],
    ['tone', 15.69, 179.6, 180.7, 4.03, .183, .38],
    ['tone', 15.82, 270.3, 271.2, 4.63, .136, .69],
    ['tone', 19.85, 359.6, 361.9, 4.22, .095, .71],
    ['air', 22.08, 680, 1738, 3.92, .162, .63, .13],
    ['tone', 24.64, 224, 289, 3.29, .097, .47],
    ['tone', 27.78, 184.4, 134.8, 3.06, .137, .38],
    ['air', 29.44, 823, 461, 2.21, .096, .28, -.10],
  ],
  settling: [
    ['air', .83, 388, 511, 1.78, .081, .26, -.24],
    ['tone', 4.10, 663.5, 666.7, 1.94, .071, .29],
    ['tone', 4.30, 1044.2, 1058.7, 1.97, .043, .32],
    ['air', 7.60, 538, 350, .94, .030, .14, -.06],
    ['tone', 9.53, 397, 393.2, 1.23, .045, .080],
    ['air', 13.19, 385, 215, 1.30, .064, .12, .11],
  ],
  quiet: textures.quiet,
};

/** Sound effects for the actual timeline rather than every render or camera
 * switch. One phase triggers once per advancing run. Cancellation and page
 * suspension fade only these voices, then stop their future scheduled starts. */
export class RetreatSceneSound {
  private phase?: RetreatSoundPhase;
  private run = -1;
  private seconds = 0;
  private cursor = 0;
  private accent?: Accent;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly noise: AudioBuffer,
  ) {}

  sync(cue: RetreatSoundCue | null): void {
    if (!cue?.phase) { this.pause(); return; }
    const completed = cue.phase === 'quiet' && cue.run === this.run && cue.seconds >= this.seconds &&
      (this.phase === 'settling' || this.phase === 'quiet');
    if (!cue.active && !completed) { this.pause(); return; }
    this.seconds = cue.seconds;
    const changed=cue.phase!==this.phase||cue.run!==this.run;
    if(changed){
      this.pause();this.phase=cue.phase;this.run=cue.run;this.cursor=0;
    }
    const local=cue.phaseElapsed;
    if(local===undefined||cue.phase==='quiet'){
      if(!changed)return;
      const accent=this.bus(),t=this.ctx.currentTime+.006;
      for(const voice of textures[cue.phase])this.voice(accent,voice,t);
      return;
    }
    const voices=staged[cue.phase];
    // Dispatch on the actual frame crossing, not 20 seconds in advance.
    // Already-heard voices are never replayed after pause; a throttle gap
    // will not stack missed transients onto the latest shot.
    while(this.cursor<voices.length&&voices[this.cursor][1]<=local+.006){
      const cueVoice=voices[this.cursor++];
      if(local-cueVoice[1]>.14)continue;
      const at=this.ctx.currentTime+.008-local;
      this.voice(this.bus(),cueVoice,Math.max(at,this.ctx.currentTime+.004-cueVoice[1]));
    }
  }

  private bus(){
    if(this.accent)return this.accent;
    const level=this.ctx.createGain();
    level.gain.value=.78;level.connect(this.out);
    return this.accent={level,voices:new Set()};
  }

  pause(): void {
    const accent = this.accent;
    if (!accent) return;
    this.accent = undefined;
    const t = this.ctx.currentTime;
    accent.level.gain.setTargetAtTime(0, t, .019);
    for (const voice of accent.voices) {
      try { voice.stop(t + .089); } catch { /* voice just ended */ }
    }
  }

  private voice(accent: Accent, spec: Voice, phaseStart: number): void {
    const [kind, beat, from, to, len, loudness, rise] = spec;
    const t = phaseStart + beat;
    const envelope = this.ctx.createGain();
    envelope.gain.value = 0;
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(loudness, t + rise);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + len);
    envelope.gain.linearRampToValueAtTime(0, t + len + .008);
    envelope.connect(accent.level);
    let source: AudioScheduledSourceNode;
    let filter: BiquadFilterNode | undefined;
    let pan: StereoPannerNode | undefined;
    if (kind === 'tone') {
      const oscillator = this.ctx.createOscillator();
      oscillator.frequency.setValueAtTime(from, t);
      oscillator.frequency.exponentialRampToValueAtTime(to, t + len * .78);
      oscillator.connect(envelope);
      source = oscillator;
    } else {
      const air = this.ctx.createBufferSource();
      air.buffer = this.noise;
      air.loop = true;
      filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = .92;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + len * .83);
      pan = this.ctx.createStereoPanner();
      pan.pan.value = spec[7];
      air.connect(filter); filter.connect(pan); pan.connect(envelope);
      source = air;
    }
    accent.voices.add(source);
    source.onended = () => {
      source.disconnect(); envelope.disconnect(); filter?.disconnect(); pan?.disconnect();
      accent.voices.delete(source);
      if (!accent.voices.size) {
        accent.level.disconnect();
        if (this.accent === accent) this.accent = undefined;
      }
    };
    source.start(t);
    source.stop(t + len + .012);
  }
}
