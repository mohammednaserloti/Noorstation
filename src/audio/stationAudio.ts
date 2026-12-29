import * as THREE from 'three';
import { evaluateRuhrPanel, isRuhrBaySupplied } from '../data/ruhrPanelModel';
import { EquipmentTag, SimulationState } from '../scene/types';

const _targetVec = new THREE.Vector3();

/**
 * 100% procedural Web Audio API sound engine for Al-Noor Gas Separation Station.
 * Generates:
 *  - Interactive equipment click sounds (valves, controllers, pumps, breakers, vessels)
 *  - Proximity-based continuous machine ambience (compressors, reciprocating pumps, flares, gas flow, switchgear)
 *  - Fault simulation warning alarm tone
 */
export class StationAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private airNoiseBuffer: AudioBuffer | null = null;

  // Persistent ambient buses
  private compGain: GainNode | null = null;
  private pumpGain: GainNode | null = null;
  private flareGain: GainNode | null = null;
  private flareFilter: BiquadFilterNode | null = null;
  private flowGain: GainNode | null = null;
  private elecGain: GainNode | null = null;
  private ventGain: GainNode | null = null;
  private ventLp: BiquadFilterNode | null = null;
  private pumpLfoGain: GainNode | null = null;
  private pumpLfoOsc: OscillatorNode | null = null;

  private initializedNodes = false;
  private lastAlarmTime = -10;
  private lastRuhrBuzzTime = -10;
  private pumpCyclePhase = 0;
  private lastAudioElapsed = 0;
  private muted = false;
  private appPaused = false;
  private disposed = false;

  public setAppPaused(paused: boolean): void {
    this.appPaused = paused;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (paused) {
      this.masterGain?.gain.cancelScheduledValues(now);
      this.masterGain?.gain.setValueAtTime(0, now);
      this.compGain?.gain.setValueAtTime(0, now);
      this.pumpGain?.gain.setValueAtTime(0, now);
      this.flareGain?.gain.setValueAtTime(0, now);
      this.flowGain?.gain.setValueAtTime(0, now);
      this.elecGain?.gain.setValueAtTime(0, now);
      this.ventGain?.gain.setValueAtTime(0, now);
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.05);
      }
    }
  }

  public unlock(): void {
    if (this.disposed || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.initializedNodes && this.ctx) {
      this.setupAmbientGraph(this.ctx);
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brownish noise tilt for realistic industrial airflow & rumble
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    return buffer;
  }

  /** Clean high-frequency airy white/soft-pink noise for pneumatic air release hiss */
  private createAirNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Light Paul Kellet pink-white blend: smooth silky hiss without harsh fizz or low rumble
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      const pink = (b0 + b1 + b2 + white * 0.55) * 0.48;
      data[i] = Math.max(-1, Math.min(1, pink));
    }
    return buffer;
  }

  private setupAmbientGraph(ctx: AudioContext): void {
    this.initializedNodes = true;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(ctx);
    this.airNoiseBuffer = this.createAirNoiseBuffer(ctx);

    // 1. Compressors & Diesel Generator hum
    this.compGain = ctx.createGain();
    this.compGain.gain.value = 0;
    const compFilter = ctx.createBiquadFilter();
    compFilter.type = 'lowpass';
    compFilter.frequency.value = 210;
    const compOsc1 = ctx.createOscillator();
    compOsc1.type = 'sawtooth';
    compOsc1.frequency.value = 58;
    const compOsc2 = ctx.createOscillator();
    compOsc2.type = 'triangle';
    compOsc2.frequency.value = 116;
    compOsc1.connect(compFilter);
    compOsc2.connect(compFilter);
    compFilter.connect(this.compGain);
    this.compGain.connect(this.masterGain);
    compOsc1.start();
    compOsc2.start();

    // 2. Reciprocating Pumps rhythmic chug (modulated by LFO)
    this.pumpGain = ctx.createGain();
    this.pumpGain.gain.value = 0;
    this.pumpLfoGain = ctx.createGain();
    this.pumpLfoGain.gain.value = 0.06;
    const pumpFilter = ctx.createBiquadFilter();
    pumpFilter.type = 'bandpass';
    pumpFilter.frequency.value = 135;
    pumpFilter.Q.value = 1.8;

    const pumpNoise = ctx.createBufferSource();
    pumpNoise.buffer = this.noiseBuffer;
    pumpNoise.loop = true;

    const pumpSubOsc = ctx.createOscillator();
    pumpSubOsc.type = 'sine';
    pumpSubOsc.frequency.value = 66;

    this.pumpLfoOsc = ctx.createOscillator();
    this.pumpLfoOsc.type = 'sine';
    this.pumpLfoOsc.frequency.value = 2.6;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.06;
    this.pumpLfoOsc.connect(lfoDepth);
    lfoDepth.connect(this.pumpLfoGain.gain);

    pumpNoise.connect(pumpFilter);
    pumpSubOsc.connect(pumpFilter);
    pumpFilter.connect(this.pumpLfoGain);
    this.pumpLfoGain.connect(this.pumpGain);
    this.pumpGain.connect(this.masterGain);
    pumpNoise.start();
    pumpSubOsc.start();
    this.pumpLfoOsc.start();

    // 3. Flare combustion roar
    this.flareGain = ctx.createGain();
    this.flareGain.gain.value = 0;
    this.flareFilter = ctx.createBiquadFilter();
    this.flareFilter.type = 'bandpass';
    this.flareFilter.frequency.value = 280;
    this.flareFilter.Q.value = 0.65;
    const flareSrc = ctx.createBufferSource();
    flareSrc.buffer = this.noiseBuffer;
    flareSrc.loop = true;
    flareSrc.connect(this.flareFilter);
    this.flareFilter.connect(this.flareGain);
    this.flareGain.connect(this.masterGain);
    flareSrc.start();

    // 4. Gas/Oil pipeline hiss near separators & control valves
    this.flowGain = ctx.createGain();
    this.flowGain.gain.value = 0;
    const flowFilter = ctx.createBiquadFilter();
    flowFilter.type = 'highpass';
    flowFilter.frequency.value = 1200;
    const flowSrc = ctx.createBufferSource();
    flowSrc.buffer = this.noiseBuffer;
    flowSrc.loop = true;
    flowSrc.connect(flowFilter);
    flowFilter.connect(this.flowGain);
    this.flowGain.connect(this.masterGain);
    flowSrc.start();

    // 5. Electrical Building 50Hz transformer hum
    this.elecGain = ctx.createGain();
    this.elecGain.gain.value = 0;
    const elecOsc = ctx.createOscillator();
    elecOsc.type = 'sine';
    elecOsc.frequency.value = 100;
    const elecOscSub = ctx.createOscillator();
    elecOscSub.type = 'triangle';
    elecOscSub.frequency.value = 50;
    elecOsc.connect(this.elecGain);
    elecOscSub.connect(this.elecGain);
    this.elecGain.connect(this.masterGain);
    elecOsc.start();
    elecOscSub.start();

    // 6. Continuous seamless pneumatic control valve air-exhaust hiss bus
    this.ventGain = ctx.createGain();
    this.ventGain.gain.value = 0;

    const ventSrc = ctx.createBufferSource();
    ventSrc.buffer = this.airNoiseBuffer;
    ventSrc.loop = true;

    const ventHp = ctx.createBiquadFilter();
    ventHp.type = 'highpass';
    ventHp.frequency.value = 1050;
    ventHp.Q.value = 0.6;

    this.ventLp = ctx.createBiquadFilter();
    this.ventLp.type = 'lowpass';
    this.ventLp.frequency.value = 4600;
    this.ventLp.Q.value = 0.55;

    const ventBodySrc = ctx.createBufferSource();
    ventBodySrc.buffer = this.airNoiseBuffer;
    ventBodySrc.loop = true;

    const ventBp = ctx.createBiquadFilter();
    ventBp.type = 'bandpass';
    ventBp.frequency.value = 1850;
    ventBp.Q.value = 0.45;

    const ventBodyMix = ctx.createGain();
    ventBodyMix.gain.value = 0.42;

    ventSrc.connect(ventHp);
    ventHp.connect(this.ventLp);
    this.ventLp.connect(this.ventGain);

    ventBodySrc.connect(ventBp);
    ventBp.connect(ventBodyMix);
    ventBodyMix.connect(this.ventGain);

    this.ventGain.connect(this.masterGain);
    ventSrc.start();
    ventBodySrc.start(0, 0.73);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playToggleSound(enabled: boolean): void {
    if (this.appPaused) return;
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(enabled ? 520 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(enabled ? 780 : 280, now + 0.09);

    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playUiClickSound(): void {
    if (this.appPaused || this.muted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const fire = () => {
      if (!this.ctx || !this.masterGain || this.muted || this.appPaused) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1050, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.04);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.055);
    };
    if (ctx.state === 'suspended') {
      void ctx.resume().then(fire).catch(() => {});
    } else {
      fire();
    }
  }

  public playClickSound(equipmentId: string): void {
    if (this.appPaused || this.muted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => this.triggerClickSound(equipmentId))
        .catch(() => {});
      return;
    }
    this.triggerClickSound(equipmentId);
  }

  private triggerClickSound(equipmentId: string): void {
    if (!this.ctx || !this.masterGain || this.muted || this.appPaused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Pneumatic controllers, control valves, floats, gauge glasses -> pneumatic air tick + short puff
    if (
      equipmentId.includes('_cv') ||
      equipmentId.startsWith('lc_') ||
      equipmentId.startsWith('pc_') ||
      equipmentId.endsWith('_float') ||
      equipmentId.endsWith('_gauge_glass')
    ) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1080, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.065);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.085);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2600;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.105);
      }
      return;
    }

    // 2. Electrical building / generators / motors / Ruhr controls -> breaker snap + pulse
    if (
      equipmentId === 'elec_building' ||
      equipmentId.startsWith('gen_') ||
      equipmentId === 'roher_pump' ||
      equipmentId.startsWith('ruhr_')
    ) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      const isPush = equipmentId.startsWith('ruhr_btn_');
      osc.frequency.setValueAtTime(isPush ? 620 : 320, now);
      osc.frequency.exponentialRampToValueAtTime(isPush ? 240 : 110, now + (isPush ? 0.065 : 0.11));
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isPush ? 0.075 : 0.12));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // 3. Flares -> short gas whoosh + spark tick
    if (equipmentId.includes('flare')) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1250, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.04);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.055);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(850, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.2);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.36, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.23);
      }
      return;
    }

    // 4. Pumps / Compressors / Sump -> mechanical starter clunk
    if (
      equipmentId.startsWith('pump_') ||
      equipmentId.startsWith('comp_') ||
      equipmentId === 'sump_pit'
    ) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.12);
      g.gain.setValueAtTime(0.3, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    // 5. Valves & Manifold -> crisp metallic handwheel clink
    if (
      equipmentId === 'manifold' ||
      equipmentId.includes('_bv') ||
      equipmentId.includes('bypass') ||
      equipmentId.includes('valve') ||
      equipmentId.includes('drain') ||
      equipmentId.startsWith('test_pd_')
    ) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.085);
      return;
    }

    // 6. Pipes -> sharp metallic pipe tap
    if (
      equipmentId.startsWith('pipe_') ||
      equipmentId.includes('_train_p') ||
      equipmentId.includes('_hdr_')
    ) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(820, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.065);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.085);
      return;
    }

    // 7. Vessels (Separators, Scrubber, Air Tank) & fallback -> resonant metallic knock + tap
    const tapOsc = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tapOsc.type = 'triangle';
    tapOsc.frequency.setValueAtTime(920, now);
    tapOsc.frequency.exponentialRampToValueAtTime(340, now + 0.05);
    tapGain.gain.setValueAtTime(0.24, now);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    tapOsc.connect(tapGain);
    tapGain.connect(this.masterGain);
    tapOsc.start(now);
    tapOsc.stop(now + 0.065);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.14);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playFaultWarningAlarm(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.appPaused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const scheduleTone = (start: number, freq: number, dur: number) => {
      if (!this.masterGain) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;

      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    // Classic industrial dual-tone warning alert (high -> low)
    scheduleTone(now, 880, 0.17);
    scheduleTone(now + 0.2, 660, 0.22);
  }

  public playRuhrBuzzerSound(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.appPaused) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2450, now);
    lp.type = 'lowpass';
    lp.frequency.value = 3400;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.015);
    g.gain.setValueAtTime(0.11, now + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  /**
   * Smoothly drives the continuous looping pneumatic air-release hiss.
   * Call every frame with 0..1 intensity (0 smoothly fades out to silence).
   */
  public setCvVentLevel(intensity: number): void {
    if (!this.ctx || !this.ventGain || !this.ventLp || !this.initializedNodes) return;
    const now = this.ctx.currentTime;
    if (this.muted || this.appPaused || intensity <= 0.005) {
      this.ventGain.gain.setTargetAtTime(0, now, 0.16);
      return;
    }
    const clamped = Math.max(0, Math.min(1, intensity));
    const targetGain = 0.045 + clamped * 0.145;
    const targetCutoff = 3200 + clamped * 2200;
    this.ventLp.frequency.setTargetAtTime(targetCutoff, now, 0.09);
    this.ventGain.gain.setTargetAtTime(targetGain, now, 0.07);
  }

  public playCvVentSound(intensity = 0.6): void {
    this.setCvVentLevel(intensity);
  }

  private playPumpStrokeSound(kind: 'suction' | 'compress', level: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.appPaused || level <= 0.008) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amp = Math.min(0.68, level * 1.95);
    const isPower = kind === 'compress';
    const weight = isPower ? 1.0 : 0.72;

    // 1. Deep dry reciprocating plunger impact (ضربة المكبس الترددية — بدون أي وشيش مستمر)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(isPower ? 148 : 196, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(isPower ? 40 : 64, now + (isPower ? 0.088 : 0.055));
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(amp * 0.98 * weight, now + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + (isPower ? 0.105 : 0.068));
    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.115);

    // 2. Crisp mechanical check-valve & crosshead knock ("تَكْ / دُمْ")
    const knockOsc = ctx.createOscillator();
    const knockFilter = ctx.createBiquadFilter();
    knockFilter.type = 'bandpass';
    knockFilter.frequency.value = isPower ? 360 : 540;
    knockFilter.Q.value = 1.6;
    const knockGain = ctx.createGain();
    knockOsc.type = 'triangle';
    knockOsc.frequency.setValueAtTime(isPower ? 490 : 720, now);
    knockOsc.frequency.exponentialRampToValueAtTime(isPower ? 115 : 190, now + 0.042);
    knockGain.gain.setValueAtTime(amp * 0.72 * weight, now);
    knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    knockOsc.connect(knockFilter);
    knockFilter.connect(knockGain);
    knockGain.connect(this.masterGain);
    knockOsc.start(now);
    knockOsc.stop(now + 0.058);

    // 3. Sharp metallic valve-seat click at stroke reversal
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(isPower ? 760 : 1080, now);
    clickOsc.frequency.exponentialRampToValueAtTime(210, now + 0.014);
    clickGain.gain.setValueAtTime(amp * 0.16 * weight, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.022);
  }

  private minDistToIds(
    camPos: THREE.Vector3,
    tags: EquipmentTag[],
    ids: string[],
  ): number {
    let best = 999;
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      if (ids.includes(t.id)) {
        const d = camPos.distanceTo(t.focusTarget);
        if (d < best) best = d;
      }
    }
    return best;
  }

  public updateAmbientAndAlarm(
    camPos: THREE.Vector3,
    tags: EquipmentTag[],
    sim: SimulationState,
    entered: boolean,
    elapsed: number,
  ): void {
    if (this.disposed || !this.ctx || !this.initializedNodes) return;
    const now = this.ctx.currentTime;

    if (!entered || this.muted || this.appPaused) {
      this.compGain?.gain.setTargetAtTime(0, now, 0.08);
      this.pumpGain?.gain.setTargetAtTime(0, now, 0.08);
      this.flareGain?.gain.setTargetAtTime(0, now, 0.08);
      this.flowGain?.gain.setTargetAtTime(0, now, 0.08);
      this.elecGain?.gain.setTargetAtTime(0, now, 0.08);
      this.ventGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const dt = this.lastAudioElapsed > 0 ? Math.max(0, Math.min(0.15, elapsed - this.lastAudioElapsed)) : 0.016;
    this.lastAudioElapsed = elapsed;

    // 1. Fault Warning Sound every ~1.8s for active fault scenarios OR spontaneous Carry Over / PSV lift
    const anyCarryOver =
      sim.separators.sep_test.carryOverActive ||
      sim.separators.sep_1.carryOverActive ||
      sim.separators.sep_2.carryOverActive ||
      sim.separators.sep_3.carryOverActive;
    const anyPsvOpen =
      sim.separators.sep_test.psvOpen ||
      sim.separators.sep_1.psvOpen ||
      sim.separators.sep_2.psvOpen ||
      sim.separators.sep_3.psvOpen;
    const anyEmptyAlarm =
      sim.separators.sep_test.emptyAlarmActive ||
      sim.separators.sep_1.emptyAlarmActive ||
      sim.separators.sep_2.emptyAlarmActive ||
      sim.separators.sep_3.emptyAlarmActive ||
      sim.pumpsTrippedByLowLevel;
    const hasActiveAlert =
      (sim.activeFault !== 'none' && !sim.faultResolvedReport) ||
      anyCarryOver ||
      anyPsvOpen ||
      anyEmptyAlarm;

    if (hasActiveAlert) {
      if (elapsed - this.lastAlarmTime >= 1.8) {
        this.lastAlarmTime = elapsed;
        this.playFaultWarningAlarm();
      }
    } else {
      this.lastAlarmTime = -10;
    }

    // 1b. Ruhr Panel Flashing Buzzer (-H15) cadence when active and not silenced
    const ruhrEval = evaluateRuhrPanel(
      sim.switchgear.ruhr,
      sim.simTimeSec,
      isRuhrBaySupplied(sim),
    );
    if (ruhrEval.buzzerSounding) {
      if (elapsed - this.lastRuhrBuzzTime >= 0.65) {
        this.lastRuhrBuzzTime = elapsed;
        this.playRuhrBuzzerSound();
      }
    } else {
      this.lastRuhrBuzzTime = -10;
    }

    // 2. Proximity-based Machine Ambience
    const hasGrid = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
    const compActive = hasGrid || sim.dieselRunning;
    let compVol = 0;
    if (compActive) {
      const dComp = this.minDistToIds(camPos, tags, [
        'compressors',
        'comp_a',
        'comp_b',
        'comp_diesel',
        'gen_a',
        'gen_b',
        'air_tank',
      ]);
      if (dComp < 22) {
        compVol = Math.pow(1 - dComp / 22, 1.5) * (sim.dieselRunning ? 0.22 : 0.14);
      }
    }
    this.compGain?.gain.setTargetAtTime(compVol, now, 0.14);

    // Reciprocating pumps: crisp silent-gap rhythmic suction/compression strikes scaled by incoming gas flow
    const pgBlk = Math.min(
      sim.manualValves.pumps_gas_train_bv1 ?? (sim.valveTrains.pumps_gas.upBlockOpen ? 1 : 0),
      sim.manualValves.pumps_gas_train_bv2 ?? (sim.valveTrains.pumps_gas.downBlockOpen ? 1 : 0),
    );
    const pgByp =
      sim.manualValves.pumps_gas_train_bypass ?? (sim.valveTrains.pumps_gas.bypassOpen ? 1 : 0);
    const totalGasSrc =
      sim.separators.sep_test.gasOutFlow * 0.28 +
      sim.separators.sep_1.gasOutFlow * 0.45 +
      sim.separators.sep_2.gasOutFlow * 0.35;
    const gasAvail = Math.min(1, totalGasSrc / 0.25);
    const gasDrive = (sim.pumpsGasCvOpening * pgBlk + pgByp * 0.9) * gasAvail;

    const exportOpen = (sim.manualValves.export_line_valve ?? 1) > 0.04;
    const activePumpCount =
      ((sim.manualValves.pump_a_suction_valve ?? 1) > 0.04 ? 1 : 0) +
      ((sim.manualValves.pump_b_suction_valve ?? 1) > 0.04 ? 1 : 0) +
      ((sim.manualValves.pump_c_suction_valve ?? 1) > 0.04 ? 1 : 0);
    const pumpsActive =
      activePumpCount > 0 &&
      gasDrive > 0.03 &&
      exportOpen &&
      sim.separators.sep_3.level > 2.2;
    if (pumpsActive) {
      let dPump = this.minDistToIds(camPos, tags, ['pumps_shed', 'pump_a', 'pump_b', 'pump_c']);
      if (dPump > 900) {
        _targetVec.set(24, 1.0, 11.4);
        dPump = camPos.distanceTo(_targetVec);
      }
      if (dPump < 38) {
        const proximity = Math.pow(1 - dPump / 38, 1.15);
        // Stroke cadence scales directly with gas supply (slow on low gas, faster as gas increases)
        const cyclesPerSec = Math.max(0.35, Math.min(2.6, 0.35 + gasDrive * 1.45));
        const prevHalf = Math.floor(this.pumpCyclePhase * 2);
        this.pumpCyclePhase += dt * cyclesPerSec * sim.speed;
        const nextHalf = Math.floor(this.pumpCyclePhase * 2);
        if (nextHalf !== prevHalf) {
          const strokeKind: 'suction' | 'compress' = nextHalf % 2 === 0 ? 'compress' : 'suction';
          this.playPumpStrokeSound(strokeKind, proximity * (0.34 + activePumpCount * 0.07));
        }
      }
    }
    // Keep continuous pump background noise muted so pumps never sound like separator hiss
    this.pumpGain?.gain.setTargetAtTime(0, now, 0.05);

    // Flare combustion roar dynamically scaled by flare gas load
    let flareVol = 0;
    const flareLoad = Math.max(
      sim.highFlareLit ? sim.highFlareLoad : 0,
      sim.lowFlareLit ? sim.lowFlareLoad : 0,
    );
    if (flareLoad > 0.01) {
      _targetVec.set(39.5, 11, -74);
      const dFlare = camPos.distanceTo(_targetVec);
      if (dFlare < 46) {
        flareVol = Math.pow(1 - dFlare / 46, 1.3) * (0.08 + flareLoad * 0.42);
      }
      this.flareFilter?.frequency.setTargetAtTime(220 + flareLoad * 240, now, 0.15);
    }
    this.flareGain?.gain.setTargetAtTime(flareVol, now, 0.14);

    // Separators & gas flow hiss
    let flowVol = 0;
    if (sim.exportRateM3h > 1 || sim.airTankBar > 1.5) {
      const dSep = this.minDistToIds(camPos, tags, ['sep_test', 'sep_1', 'sep_2', 'sep_3', 'scrubber']);
      if (dSep < 14) {
        flowVol = Math.pow(1 - dSep / 14, 1.5) * 0.08;
      }
    }
    this.flowGain?.gain.setTargetAtTime(flowVol, now, 0.14);

    // Electrical building transformer hum
    let elecVol = 0;
    if (sim.powerOk) {
      const dElec = this.minDistToIds(camPos, tags, ['elec_building']);
      if (dElec < 14) {
        elecVol = Math.pow(1 - dElec / 14, 1.5) * 0.09;
      }
    }
    this.elecGain?.gain.setTargetAtTime(elecVol, now, 0.14);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
