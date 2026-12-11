import * as THREE from 'three';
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

  // Persistent ambient buses
  private compGain: GainNode | null = null;
  private pumpGain: GainNode | null = null;
  private flareGain: GainNode | null = null;
  private flowGain: GainNode | null = null;
  private elecGain: GainNode | null = null;
  private pumpLfoGain: GainNode | null = null;
  private pumpLfoOsc: OscillatorNode | null = null;

  private initializedNodes = false;
  private lastAlarmTime = -10;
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

  private setupAmbientGraph(ctx: AudioContext): void {
    this.initializedNodes = true;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(ctx);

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
    const flareFilter = ctx.createBiquadFilter();
    flareFilter.type = 'bandpass';
    flareFilter.frequency.value = 320;
    flareFilter.Q.value = 0.7;
    const flareSrc = ctx.createBufferSource();
    flareSrc.buffer = this.noiseBuffer;
    flareSrc.loop = true;
    flareSrc.connect(flareFilter);
    flareFilter.connect(this.flareGain);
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

  public playClickSound(equipmentId: string): void {
    if (this.appPaused) return;
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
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
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2600;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.12, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.1);
      }
      return;
    }

    // 2. Electrical building / generators / motors -> breaker snap + 100Hz pulse
    if (
      equipmentId === 'elec_building' ||
      equipmentId.startsWith('gen_') ||
      equipmentId === 'roher_pump'
    ) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.11);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // 3. Flares -> short gas whoosh
    if (equipmentId.includes('flare')) {
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(750, now);
        lp.frequency.exponentialRampToValueAtTime(220, now + 0.2);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24, now);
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
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
      g.gain.setValueAtTime(0.16, now);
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
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.055);
      g.gain.setValueAtTime(0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    // 6. Vessels (Separators, Scrubber, Air Tank) -> deep resonant metallic tap
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.14);
    g.gain.setValueAtTime(0.2, now);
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
      return;
    }

    // 1. Fault Warning Sound every ~1.8s when a fault scenario is active
    if (sim.activeFault !== 'none' && !sim.faultResolvedReport) {
      if (elapsed - this.lastAlarmTime >= 1.8) {
        this.lastAlarmTime = elapsed;
        this.playFaultWarningAlarm();
      }
    } else {
      this.lastAlarmTime = -10;
    }

    // 2. Proximity-based Machine Ambience
    const hasGrid = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
    const compActive = hasGrid || sim.dieselRunning;
    let compVol = 0;
    if (compActive) {
      const dComp = this.minDistToIds(camPos, tags, ['comp_a', 'comp_b', 'comp_diesel', 'gen_a', 'gen_b', 'air_tank']);
      if (dComp < 22) {
        compVol = Math.pow(1 - dComp / 22, 1.5) * (sim.dieselRunning ? 0.22 : 0.14);
      }
    }
    this.compGain?.gain.setTargetAtTime(compVol, now, 0.14);

    // Reciprocating pumps cadence & proximity
    const pumpsGasSupplyOk =
      (sim.valveTrains.pumps_gas.upBlockOpen &&
        sim.valveTrains.pumps_gas.downBlockOpen &&
        sim.pumpsGasCvOpening > 0.05) ||
      sim.valveTrains.pumps_gas.bypassOpen;
    const pumpsActive =
      (sim.pumpsRunning.a || sim.pumpsRunning.b || sim.pumpsRunning.c) &&
      pumpsGasSupplyOk &&
      sim.separators.sep_3.level > 2.2;
    let pumpVol = 0;
    if (pumpsActive) {
      const dPump = this.minDistToIds(camPos, tags, ['pump_a', 'pump_b', 'pump_c']);
      if (dPump < 18) {
        pumpVol = Math.pow(1 - dPump / 18, 1.4) * 0.25;
      }
      if (this.pumpLfoOsc) {
        this.pumpLfoOsc.frequency.setTargetAtTime(2.0 + sim.pumpsGasCvOpening * 2.5, now, 0.15);
      }
    }
    this.pumpGain?.gain.setTargetAtTime(pumpVol, now, 0.14);

    // Flare combustion roar
    let flareVol = 0;
    if (sim.highFlareLit || sim.lowFlareLit) {
      _targetVec.set(38.5, 14, -38);
      const dFlare = camPos.distanceTo(_targetVec);
      if (dFlare < 28) {
        flareVol = Math.pow(1 - dFlare / 28, 1.4) * 0.24;
      }
    }
    this.flareGain?.gain.setTargetAtTime(flareVol, now, 0.16);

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
