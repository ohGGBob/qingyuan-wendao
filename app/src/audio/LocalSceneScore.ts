/** Relative to the *running cinematic*, never to the game/world clock. A new
 * run seeks from its configured first note even if the last run was cancelled. */
export type LocalScoreCue = Readonly<{ active: boolean; seconds: number; run: number }>;
export type LocalScoreStatus =
  'fallback' | 'loading' | 'ready' | 'waiting' | 'playing' | 'preview' | 'blocked' | 'failed' | 'finished';
export type LocalScoreState = Readonly<{ status: LocalScoreStatus; name: string; duration: number | null }>;

const maximumBytes = 100 * 1024 * 1024;
const previewSeconds = 6;
const hardDrift = .32;
const settledDrift = .075;
const extensions = /\.(?:mp3|m4a|aac|wav|ogg|oga|opus|flac|weba)$/i;
export const localScoreAccept = 'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.weba';

export interface LocalScorePort {
  makeAudio(): HTMLAudioElement;
  makeUrl(file: Blob): string;
  revokeUrl(url: string): void;
}
const browserPort: LocalScorePort = {
  makeAudio: () => new Audio(),
  makeUrl: file => URL.createObjectURL(file),
  revokeUrl: url => URL.revokeObjectURL(url),
};

type Track = {
  audio: HTMLAudioElement;
  url: string;
  name: string;
  clean: () => void;
};
type Mode = 'scene' | 'preview';
type Request = { mode: Mode; run: number };
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));
const bounded = (n: number, high: number) => Number.isFinite(n) ? clamp(n, 0, high) : 0;

/** A player-selected, session-only local file. No upload, stream, storage or
 * bundled master. The caller's score-duck callback is true only while the
 * local track is actually audible (not merely selected or pending playback). */
export class LocalSceneScore {
  private track?: Track;
  private cue: LocalScoreCue | null = null;
  private request?: Request;
  private previewEnd?: number;
  private finishedRun?: number;
  private blocked = false;
  private broken = false;
  private suspended = false;
  private disposed = false;
  private audible = false;
  private pending = false;
  private token = 0;
  private startAt = 0;
  private beginAt = 0;
  private stateValue: LocalScoreState = { status: 'fallback', name: '', duration: null };
  private readonly observers = new Set<(state: LocalScoreState) => void>();

  constructor(
    private readonly onAudible: (audible: boolean) => void = () => {},
    private readonly port: LocalScorePort = browserPort,
  ) {}

  get state(): LocalScoreState { return this.stateValue; }

  subscribe(observer: (state: LocalScoreState) => void): () => void {
    this.observers.add(observer);
    observer(this.stateValue);
    return () => { this.observers.delete(observer); };
  }

  load(file: File): boolean {
    if (this.disposed || file.size <= 0 || file.size > maximumBytes ||
      (!extensions.test(file.name) && !file.type.toLowerCase().startsWith('audio/'))) return false;
    let audio: HTMLAudioElement;
    let url: string;
    try {
      audio = this.port.makeAudio();
      url = this.port.makeUrl(file);
    } catch { return false; }

    // Bind to this element, not to whichever file was most recently chosen.
    // Late errors/play promises from a replaced track must not alter its successor.
    this.unload();
    this.broken = this.blocked = false;
    this.finishedRun = undefined;
    audio.preload = 'auto';
    audio.loop = false;
    audio.volume = .68;
    const current = () => this.track?.audio === audio && !this.disposed;
    const events = {
      loadedmetadata: () => {
        if (!current() || this.broken) return;
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) { this.fail(); return; }
        this.reconcile(true);
      },
      playing: () => {
        if (!current() || !this.request || this.suspended || audio.paused) return;
        this.setAudible(true);
        this.publish(this.request.mode === 'scene' ? 'playing' : 'preview');
      },
      waiting: () => {
        if (!current() || !this.request) return;
        this.setAudible(false);
        this.publish('loading');
      },
      ended: () => {
        if (!current()) return;
        // A queued `ended` that predates a replay seek is no longer relevant.
        if (!audio.ended) return;
        this.previewEnd = undefined;
        this.finishedRun = this.cue?.active ? this.cue.run : undefined;
        this.stop();
        this.publish(this.cue?.active ? 'finished' : 'ready');
      },
      timeupdate: () => {
        if (!current() || this.previewEnd === undefined ||
          this.request?.mode !== 'preview' || audio.currentTime < this.previewEnd) return;
        this.previewEnd = undefined;
        this.reconcile();
      },
      error: () => { if (current()) this.fail(); },
    };
    for (const [event, handler] of Object.entries(events)) audio.addEventListener(event, handler);
    this.track = {
      audio, url, name: file.name,
      clean: () => {
        for (const [event, handler] of Object.entries(events)) audio.removeEventListener(event, handler);
      },
    };
    this.publish('loading');
    try { audio.src = url; audio.load(); } catch { this.fail(); }
    this.reconcile();
    return true;
  }

  /** Scene second at which the track enters; audio second from which it plays. */
  setCuePoints(sceneStart: number, audioStart: number): void {
    const begin = bounded(sceneStart, 600);
    const start = bounded(audioStart, 24 * 60 * 60);
    if (begin === this.beginAt && start === this.startAt) return;
    this.beginAt = begin;
    this.startAt = start;
    this.previewEnd = undefined;
    this.finishedRun = undefined;
    this.reconcile(true);
  }

  /** Call on a real button gesture. A second tap dismisses the six-second
   * listen. If the scene is active it retries that scene, never plays over it. */
  audition(): void {
    if (!this.track || this.broken || this.suspended || this.disposed) return;
    this.blocked = false;
    if (!this.cue?.active) {
      this.previewEnd = this.previewEnd === undefined ? this.startAt + previewSeconds : undefined;
    }
    this.reconcile(!this.request);
  }

  sync(cue: LocalScoreCue | null): void {
    if (this.disposed) return;
    const next = cue && Number.isSafeInteger(cue.run) && cue.run >= 0 &&
      Number.isFinite(cue.seconds) && cue.seconds >= 0 ? cue : null;
    if (next?.run !== this.cue?.run) this.blocked = false;
    if (next?.active) this.previewEnd = undefined;
    this.cue = next;
    this.reconcile();
  }

  suspend(suspended: boolean): void {
    if (suspended === this.suspended || this.disposed) return;
    this.suspended = suspended;
    this.previewEnd = undefined;
    this.reconcile();
  }

  clear(): void {
    this.unload();
    this.broken = this.blocked = false;
    this.startAt = this.beginAt = 0;
    this.finishedRun = undefined;
    this.publish('fallback');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.observers.clear();
  }

  private reconcile(forceSeek = false): void {
    const audio = this.track?.audio;
    if (!audio || this.disposed) return;
    if (this.broken) return;
    const fromScene = this.cue?.active === true;
    const duration = this.duration;
    const offset = fromScene ? this.cue!.seconds - this.beginAt : 0;
    const pos = this.startAt + Math.max(0, offset);
    const desired = !this.suspended && ((fromScene && offset >= 0) || this.previewEnd !== undefined);
    if (this.blocked && !this.suspended && (!fromScene || offset >= 0)) { this.publish('blocked'); return; }
    if (desired && fromScene && this.finishedRun === this.cue!.run) { this.publish('finished'); return; }
    if (!desired || (duration !== null && pos >= duration)) {
      this.stop();
      if (duration !== null && pos >= duration && desired) {
        this.previewEnd = undefined;
        this.publish('finished');
      } else {
        this.publish(!this.suspended && fromScene && offset < 0 ? 'waiting' : duration === null ? 'loading' : 'ready');
      }
      return;
    }
    const mode = fromScene ? 'scene' : 'preview';
    const run = fromScene ? this.cue!.run : -1;
    const start = !this.request || this.request.mode !== mode || this.request.run !== run;
    if (start) this.stop();
    if (start) this.request = { mode, run };
    // Preview starts at the trim point once; then the element clock advances.
    // Live mode corrects clock differences without resetting at camera cuts.
    if (start || forceSeek || (mode === 'scene' && !audio.seeking && Math.abs(audio.currentTime - pos) > hardDrift)) {
      try { audio.currentTime = pos; } catch { /* seek once metadata arrives */ }
    }
    if (mode === 'scene' && !audio.seeking) {
      const drift = pos - audio.currentTime;
      const rate = Math.abs(drift) > settledDrift ? clamp(1 + drift * .25, .94, 1.06) : 1;
      if (Math.abs(audio.playbackRate - rate) > .012 || rate === 1 && audio.playbackRate !== 1) {
        audio.playbackRate = rate;
      }
    }
    if (audio.paused && !this.pending) this.start(audio);
  }

  private start(audio: HTMLAudioElement): void {
    const token = ++this.token;
    this.pending = true;
    this.publish('loading');
    const live = () => token === this.token && this.track?.audio === audio && this.request && !this.suspended;
    const rejected = (error: unknown) => {
      if (!live()) return;
      this.stop();
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.blocked = true;
        this.previewEnd = undefined;
        this.publish('blocked');
      } else {
        this.fail();
      }
    };
    try {
      void audio.play().then(() => {
        if (!live()) {
          if (this.track?.audio !== audio || !this.request || this.suspended) audio.pause();
          return;
        }
        this.pending = false;
        if (!audio.paused && audio.readyState >= 3) {
          this.setAudible(true);
          this.publish(this.request!.mode === 'scene' ? 'playing' : 'preview');
        }
      }).catch(rejected);
    } catch (error) { rejected(error); }
  }

  private setAudible(audible: boolean): void {
    if (audible === this.audible) return;
    this.audible = audible;
    this.onAudible(audible);
  }

  private stop(): void {
    if (!this.request && !this.pending && !this.audible) return;
    ++this.token;
    this.request = undefined;
    this.pending = false;
    const audio = this.track?.audio;
    if (audio) {
      audio.pause();
      if (audio.playbackRate !== 1) audio.playbackRate = 1;
    }
    this.setAudible(false);
  }

  private fail(): void {
    this.broken = true;
    this.previewEnd = undefined;
    this.stop();
    this.publish('failed');
  }

  private unload(): void {
    this.previewEnd = undefined;
    this.stop();
    const track = this.track;
    if (!track) return;
    this.track = undefined;
    track.clean();
    // Release a decoder plus any mapped file memory before discarding its URL.
    try {
      track.audio.removeAttribute('src');
      track.audio.load();
    } finally { this.port.revokeUrl(track.url); }
  }

  private get duration(): number | null {
    const n = this.track?.audio.duration;
    return n !== undefined && Number.isFinite(n) && n > 0 ? n : null;
  }

  private publish(status: LocalScoreStatus): void {
    const name = this.track?.name ?? '';
    const duration = this.duration;
    if (status === this.stateValue.status && name === this.stateValue.name && duration === this.stateValue.duration) return;
    this.stateValue = { status, name, duration };
    for (const observer of this.observers) observer(this.stateValue);
  }
}
