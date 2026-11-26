import { type CinemaStudioSpec, type ComputedSeat } from "../data/studios";

let activeCtx: AudioContext | null = null;
let stopTimer: number | null = null;

export function stopSpatialAudioTest() {
  if (stopTimer !== null) {
    window.clearTimeout(stopTimer);
    stopTimer = null;
  }
  if (activeCtx) {
    activeCtx.close().catch(() => undefined);
    activeCtx = null;
  }
}

/**
 * Synthesizes a 3-second spatial surround sweep (Left -> Center -> Right -> LFE Sub)
 * whose stereo balance, low-pass warmth, and level reflect the physical (x, z)
 * position of `seat` inside `studio`.
 */
export function playSpatialAudioTest(
  studio: CinemaStudioSpec,
  seat: ComputedSeat,
  onDone?: () => void
): boolean {
  stopSpatialAudioTest();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;

  const ctx = new AudioCtx();
  activeCtx = ctx;

  const halfRoomW = Math.max(6, (studio.cols * studio.seatPitchM) / 2);
  // If user sits on far-left (seat.x < 0), center screen sound shifts slightly right (+pan)
  const seatBiasPan = Math.max(-0.78, Math.min(0.78, -seat.x / (halfRoomW * 1.15)));
  const maxDist = studio.firstRowDistM + studio.rows * studio.rowPitchM;
  const distRatio = Math.max(0, Math.min(1, seat.distanceM / Math.max(10, maxDist)));
  const masterLevel = 0.24 - distRatio * 0.06;

  const masterGain = ctx.createGain();
  masterGain.gain.value = masterLevel;
  masterGain.connect(ctx.destination);

  // Subtle air absorption filter: farther seats have slightly warmer high-frequency rolloff
  const airFilter = ctx.createBiquadFilter();
  airFilter.type = "lowpass";
  airFilter.frequency.value = 6200 - distRatio * 2200;
  airFilter.connect(masterGain);

  const scheduleTone = (
    startOffset: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    panValue: number,
    wave: OscillatorType = "triangle",
    gainPeak = 0.65
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();

    osc.type = wave;
    const t0 = ctx.currentTime + startOffset;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration);

    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panValue)), t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(airFilter);

    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  };

  // 1. Left front surround channel
  scheduleTone(0.05, 0.55, 330, 440, Math.max(-1, -0.75 + seatBiasPan * 0.45), "triangle", 0.55);
  // 2. Center dialogue / screen anchor (noticeably shifted on side seats!)
  scheduleTone(0.7, 0.68, 523.25, 587.33, seatBiasPan, "sine", 0.72);
  scheduleTone(0.7, 0.68, 261.63, 293.66, seatBiasPan, "triangle", 0.35);
  // 3. Right front surround channel
  scheduleTone(1.48, 0.55, 392, 493.88, Math.min(1, 0.75 + seatBiasPan * 0.45), "triangle", 0.55);
  // 4. Deep cinema LFE subwoofer swell centered on seat
  scheduleTone(2.12, 0.85, 82, 55, seatBiasPan * 0.3, "sine", 0.9);

  stopTimer = window.setTimeout(() => {
    stopSpatialAudioTest();
    onDone?.();
  }, 3150);

  return true;
}
