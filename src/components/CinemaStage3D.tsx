import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  type CinemaStudioSpec,
  type ComputedSeat,
  type ProjectionSceneMode,
  type ScreenAspectMode,
  zoneLabelId,
} from "../data/studios";

export type CameraViewMode = "intro" | "topdown" | "pov" | "orbit";

interface CinemaStage3DProps {
  studio: CinemaStudioSpec;
  seats: ComputedSeat[];
  selectedSeat: ComputedSeat | null;
  selectedSeatIds?: string[];
  compareSeat: ComputedSeat | null;
  splitCompareActive?: boolean;
  occupiedIds: Set<string>;
  viewMode: CameraViewMode;
  houseLightsOn: boolean;
  heatmapMode?: boolean;
  showFrontViewers?: boolean;
  screenAspect?: ScreenAspectMode;
  screenScene?: ProjectionSceneMode;
  compactHud?: boolean;
  minimalHud?: boolean;
  interactive?: boolean;
  filmTitle?: string;
  tourActive?: boolean;
  capturePovRef?: React.MutableRefObject<(() => string | null) | null>;
  onSelectSeat: (seatId: string) => void;
  onViewModeChange: (mode: CameraViewMode) => void;
  onToggleSplitCompare?: () => void;
  onTourEnd?: () => void;
  onSceneReady?: () => void;
}

function buildScreenGeometry(studio: CinemaStudioSpec): THREE.BufferGeometry {
  const segsX = studio.screenCurveRadiusM > 0 ? 44 : 1;
  const geom = new THREE.PlaneGeometry(studio.screenWidthM, studio.screenHeightM, segsX, 1);

  if (studio.screenCurveRadiusM > 0) {
    const pos = geom.attributes.position;
    const r = studio.screenCurveRadiusM;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const theta = x / r;
      const newX = r * Math.sin(theta);
      const curveZ = r * (1 - Math.cos(theta));
      pos.setX(i, newX);
      pos.setZ(i, curveZ);
    }
    geom.computeVertexNormals();
  }

  return geom;
}

function createExitSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#062b1c";
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = "#19d67c";
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 86);
    ctx.fillStyle = "#52ffb0";
    ctx.font = "900 42px 'Red Hat Display', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("KELUAR", 128, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRowMarkerTexture(letter: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#16110a";
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = "#e5a93c";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 56, 56);
    ctx.fillStyle = "#f4d28b";
    ctx.font = "900 36px 'Red Hat Display', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letter, 32, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVelvetBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(256, 256);
    const data = img.data;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        // Fine woven plush nap micro-texture for soft velvet sheen breakup
        const n1 = Math.sin(x * 0.42 + y * 0.17) * 0.5 + 0.5;
        const n2 = Math.sin(x * 1.9 - y * 2.3) * 0.5 + 0.5;
        const grain = Math.abs(Math.sin(x * 12.9898 + y * 78.233)) % 1;
        const v = Math.floor(108 + n1 * 18 + n2 * 14 + grain * 18);
        const idx = (y * 256 + x) * 4;
        data[idx] = v;
        data[idx + 1] = v;
        data[idx + 2] = v;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function drawProjectionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tSec: number,
  studio: CinemaStudioSpec,
  aspect: ScreenAspectMode,
  sceneMode: ProjectionSceneMode,
  filmTitle?: string
) {
  ctx.fillStyle = "#050508";
  ctx.fillRect(0, 0, width, height);

  const barH = aspect === "scope" ? 78 : aspect === "flat" ? 32 : 12;
  const innerY = barH;
  const innerH = height - barH * 2;
  const aspectLabel =
    aspect === "scope" ? "2.39:1 SCOPE" : aspect === "imax" ? "1.90:1 IMAX EXPANDED" : "1.85:1 FLAT";
  const cx = width / 2;
  const cy = innerY + innerH * 0.45;

  if (sceneMode === "imax-grid") {
    // Precision optical calibration grid to judge edge distortion and screen curvature
    ctx.fillStyle = "#0e1017";
    ctx.fillRect(18, innerY, width - 36, innerH);

    ctx.strokeStyle = "rgba(243, 241, 236, 0.22)";
    ctx.lineWidth = 1.5;
    const cols = 12;
    const rows = 6;
    for (let i = 0; i <= cols; i++) {
      const gx = 18 + ((width - 36) / cols) * i;
      ctx.beginPath();
      ctx.moveTo(gx, innerY);
      ctx.lineTo(gx, innerY + innerH);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      const gy = innerY + (innerH / rows) * j;
      ctx.beginPath();
      ctx.moveTo(18, gy);
      ctx.lineTo(width - 18, gy);
      ctx.stroke();
    }

    // Optical center circles
    ctx.strokeStyle = "#e5a93c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, innerY + innerH / 2, Math.min(innerH * 0.36, 130), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#f3f1ec";
    ctx.font = "900 36px 'Red Hat Display', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`KALIBRASI OPTIK ${studio.shortName}`, cx, innerY + innerH / 2 - 14);
    ctx.fillStyle = "#e5a93c";
    ctx.font = "700 18px 'Red Hat Text', sans-serif";
    ctx.fillText(
      `${aspectLabel}  |  ${studio.screenWidthM.toFixed(1)}M x ${studio.screenHeightM.toFixed(1)}M  |  ${
        studio.screenCurveRadiusM > 0 ? `LENGKUNG R${studio.screenCurveRadiusM}M` : "DATAR"
      }`,
      cx,
      innerY + innerH / 2 + 22
    );
  } else if (sceneMode === "subtitles") {
    // Cool moonlit night scene focused on testing 2-line Indonesian subtitle readability
    const nightGrad = ctx.createLinearGradient(0, innerY, width, innerY + innerH);
    nightGrad.addColorStop(0, "#0b1528");
    nightGrad.addColorStop(0.55, "#15243d");
    nightGrad.addColorStop(1, "#080d17");
    ctx.fillStyle = nightGrad;
    ctx.fillRect(18, innerY, width - 36, innerH);

    // Subtle moving street-lamp bokeh circles
    for (let k = 0; k < 5; k++) {
      const bx = width * (0.15 + k * 0.17) + Math.sin(tSec * 0.5 + k) * 18;
      const by = innerY + innerH * (0.28 + (k % 2) * 0.16);
      const rg = ctx.createRadialGradient(bx, by, 4, bx, by, 72);
      rg.addColorStop(0, k % 2 === 0 ? "rgba(130, 185, 255, 0.32)" : "rgba(229, 169, 60, 0.28)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(bx - 72, by - 72, 144, 144);
    }

    // Silhouette dialogue actors left & right
    ctx.fillStyle = "rgba(7, 10, 16, 0.85)";
    ctx.beginPath();
    ctx.arc(width * 0.3, innerY + innerH * 0.48, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(width * 0.22, innerY + innerH * 0.56, width * 0.16, innerH * 0.44);

    ctx.beginPath();
    ctx.arc(width * 0.72, innerY + innerH * 0.45, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(width * 0.64, innerY + innerH * 0.54, width * 0.16, innerH * 0.46);

    ctx.fillStyle = "rgba(243, 241, 236, 0.65)";
    ctx.font = "700 16px 'Red Hat Text', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`TES BACA SUBTITEL 2 BARIS  |  ${aspectLabel}`, cx, innerY + 34);

    // Realistic 2-line Indonesian cinema subtitle test block
    ctx.fillStyle = "rgba(5, 7, 12, 0.82)";
    ctx.fillRect(cx - 330, innerY + innerH - 86, 660, 68);
    ctx.fillStyle = "#f9f6ee";
    ctx.font = "700 22px 'Red Hat Text', sans-serif";
    ctx.fillText("Kita tidak bisa kembali sebelum fajar tiba.", cx, innerY + innerH - 60);
    ctx.fillText("Semua jalur keluar kota sudah ditutup sejak malam.", cx, innerY + innerH - 32);
  } else if (sceneMode === "countdown") {
    // Classic 35mm film-leader countdown reel (3 -> 2 -> 1)
    ctx.fillStyle = "#141218";
    ctx.fillRect(18, innerY, width - 36, innerH);

    // Subtle film flicker
    const flicker = 0.04 + 0.04 * Math.abs(Math.sin(tSec * 24));
    ctx.fillStyle = `rgba(243, 241, 236, ${flicker})`;
    ctx.fillRect(18, innerY, width - 36, innerH);

    const cycle = tSec % 4;
    const digit = cycle < 1 ? "3" : cycle < 2 ? "2" : cycle < 3 ? "1" : "MULAI";
    const frac = cycle % 1;
    const midY = innerY + innerH / 2;
    const ringR = Math.min(innerH * 0.36, 138);

    // Crosshairs
    ctx.strokeStyle = "rgba(243, 241, 236, 0.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, innerY + 12);
    ctx.lineTo(cx, innerY + innerH - 12);
    ctx.moveTo(18, midY);
    ctx.lineTo(width - 18, midY);
    ctx.stroke();

    // Concentric rings
    ctx.strokeStyle = "#f3f1ec";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, midY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(229, 169, 60, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, midY, ringR * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // Sweeping radar wipe wedge
    ctx.fillStyle = "rgba(229, 169, 60, 0.22)";
    ctx.beginPath();
    ctx.moveTo(cx, midY);
    ctx.arc(cx, midY, ringR, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = digit === "MULAI" ? "#e5a93c" : "#f3f1ec";
    ctx.font = `900 ${digit === "MULAI" ? 72 : 124}px 'Red Hat Display', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(digit, cx, midY + 4);

    ctx.fillStyle = "#b5b0be";
    ctx.font = "700 16px 'Red Hat Text', sans-serif";
    ctx.fillText(`PROYEKTOR 35MM · ${studio.shortName} · ${aspectLabel}`, cx, innerY + innerH - 28);
  } else if (sceneMode === "contrast") {
    // High-contrast dark thriller lighting to test exit-sign & aisle LED glare
    ctx.fillStyle = "#060508";
    ctx.fillRect(18, innerY, width - 36, innerH);

    const beamX = width * (0.28 + 0.44 * (0.5 + 0.5 * Math.sin(tSec * 0.65)));
    const spot = ctx.createRadialGradient(beamX, cy, 12, beamX, cy, 240);
    spot.addColorStop(0, "rgba(255, 244, 224, 0.44)");
    spot.addColorStop(0.45, "rgba(217, 56, 41, 0.24)");
    spot.addColorStop(1, "rgba(6, 5, 8, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(18, innerY, width - 36, innerH);

    ctx.fillStyle = "#f3f1ec";
    ctx.font = "900 40px 'Red Hat Display', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ADEGAN KONTRAS GELAP", cx, cy - 12);
    ctx.fillStyle = "#e5a93c";
    ctx.font = "700 18px 'Red Hat Text', sans-serif";
    ctx.fillText(`CEK SILAU LAMPU TANGGA & PAPAN KELUAR  |  ${aspectLabel}`, cx, cy + 26);
  } else {
    // Atmospheric Moonlit Twilight Horizon — clean cinematic projection frame
    const horizonY = innerY + innerH * 0.66;
    const skyGrad = ctx.createLinearGradient(0, innerY, width * 0.85, horizonY);
    skyGrad.addColorStop(0, "#1c2d42");
    skyGrad.addColorStop(0.45, "#3a4c60");
    skyGrad.addColorStop(0.82, "#7f7976");
    skyGrad.addColorStop(1, "#c29c7a");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(18, innerY, width - 36, horizonY - innerY);

    // Warm twilight haze glow near right horizon
    const glowX = width * (0.74 + Math.sin(tSec * 0.18) * 0.02);
    const duskGlow = ctx.createRadialGradient(glowX, horizonY, 10, glowX, horizonY, 320);
    duskGlow.addColorStop(0, "rgba(246, 204, 152, 0.56)");
    duskGlow.addColorStop(0.5, "rgba(210, 158, 118, 0.2)");
    duskGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = duskGlow;
    ctx.fillRect(18, innerY, width - 36, horizonY - innerY);

    // Rising pale full moon over left horizon
    const moonX = width * 0.34;
    const moonY = horizonY - 38 + Math.sin(tSec * 0.22) * 3;
    const moonR = Math.min(innerH * 0.16, 46);
    const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 3.1);
    moonHalo.addColorStop(0, "rgba(250, 232, 198, 0.42)");
    moonHalo.addColorStop(1, "rgba(250, 232, 198, 0)");
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 3.1, 0, Math.PI * 2);
    ctx.fill();

    const moonDisc = ctx.createRadialGradient(
      moonX - moonR * 0.25,
      moonY - moonR * 0.2,
      moonR * 0.1,
      moonX,
      moonY,
      moonR
    );
    moonDisc.addColorStop(0, "#f5ead6");
    moonDisc.addColorStop(0.7, "#d9ccb4");
    moonDisc.addColorStop(1, "#afa28d");
    ctx.fillStyle = moonDisc;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle lunar mare texture spots
    ctx.fillStyle = "rgba(115, 106, 94, 0.22)";
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.22, moonY + moonR * 0.08, moonR * 0.28, 0, Math.PI * 2);
    ctx.arc(moonX + moonR * 0.2, moonY - moonR * 0.16, moonR * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Calm dusk ocean surface
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, innerY + innerH);
    seaGrad.addColorStop(0, "#2b3b4e");
    seaGrad.addColorStop(0.45, "#192534");
    seaGrad.addColorStop(1, "#0b111a");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(18, horizonY, width - 36, innerY + innerH - horizonY);

    // Shimmering moon reflection path on water
    for (let r = 0; r < 14; r++) {
      const frac = r / 14;
      const ry = horizonY + 4 + frac * (innerY + innerH - horizonY - 12);
      const rw = (moonR * 1.45 - frac * 18) + Math.sin(tSec * 1.6 + r * 1.3) * 8;
      ctx.fillStyle = `rgba(235, 222, 198, ${(0.28 * (1 - frac)).toFixed(3)})`;
      ctx.fillRect(moonX - rw / 2, ry, rw, 2.5);
    }

    // Distant lighthouse / reef silhouette on right horizon
    const shipX = width * 0.64;
    ctx.fillStyle = "rgba(18, 24, 34, 0.84)";
    ctx.beginPath();
    ctx.moveTo(shipX - 38, horizonY + 1);
    ctx.lineTo(shipX + 34, horizonY + 1);
    ctx.lineTo(shipX + 26, horizonY - 5);
    ctx.lineTo(shipX + 3, horizonY - 5);
    ctx.lineTo(shipX + 1, horizonY - 22);
    ctx.lineTo(shipX - 3, horizonY - 22);
    ctx.lineTo(shipX - 6, horizonY - 6);
    ctx.lineTo(shipX - 30, horizonY - 6);
    ctx.closePath();
    ctx.fill();

    // Subtle film title caption at bottom edge (clean, restrained)
    if (filmTitle) {
      ctx.fillStyle = "rgba(245, 245, 247, 0.72)";
      ctx.font = "600 15px 'Inter', -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `${filmTitle}  ·  ${aspectLabel}`,
        cx,
        innerY + innerH - 22
      );
    }
  }

  // Optical framing brackets only in calibration grid mode
  if (sceneMode === "imax-grid") {
    ctx.strokeStyle = "rgba(243, 241, 236, 0.28)";
    ctx.lineWidth = 2;
    const pad = 34;
    const brk = 26;
    ctx.beginPath();
    ctx.moveTo(pad, innerY + pad + brk);
    ctx.lineTo(pad, innerY + pad);
    ctx.lineTo(pad + brk, innerY + pad);
    ctx.moveTo(width - pad - brk, innerY + pad);
    ctx.lineTo(width - pad, innerY + pad);
    ctx.lineTo(width - pad, innerY + pad + brk);
    ctx.moveTo(pad, innerY + innerH - pad - brk);
    ctx.lineTo(pad, innerY + innerH - pad);
    ctx.lineTo(pad + brk, innerY + innerH - pad);
    ctx.moveTo(width - pad - brk, innerY + innerH - pad);
    ctx.lineTo(width - pad, innerY + innerH - pad);
    ctx.lineTo(width - pad, innerY + innerH - pad - brk);
    ctx.stroke();
  }
}

export function CinemaStage3D({
  studio,
  seats,
  selectedSeat,
  selectedSeatIds,
  compareSeat,
  splitCompareActive = false,
  occupiedIds,
  viewMode,
  houseLightsOn,
  heatmapMode = false,
  showFrontViewers = false,
  screenAspect = "scope",
  screenScene = "cinematic",
  compactHud = false,
  minimalHud = false,
  interactive = true,
  filmTitle,
  tourActive = false,
  capturePovRef,
  onSelectSeat,
  onViewModeChange,
  onToggleSplitCompare,
  onTourEnd,
  onSceneReady,
}: CinemaStage3DProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [hoveredSeat, setHoveredSeat] = useState<ComputedSeat | null>(null);
  const [lookOffset, setLookOffset] = useState({ yaw: 0, pitch: 0 });
  const [cinemaFullscreen, setCinemaFullscreen] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);

  const seatsRef = useRef(seats);
  const selectedIdRef = useRef<string | null>(selectedSeat?.id ?? null);
  const selectedIdsSetRef = useRef<Set<string>>(new Set(selectedSeatIds ?? []));
  const compareIdRef = useRef<string | null>(compareSeat?.id ?? null);
  const splitActiveRef = useRef(Boolean(splitCompareActive && compareSeat));
  const splitRatioRef = useRef(splitRatio);
  const occupiedRef = useRef(occupiedIds);
  const viewModeRef = useRef(viewMode);
  const houseLightsRef = useRef(houseLightsOn);
  const heatmapRef = useRef(heatmapMode);
  const frontViewersRef = useRef(showFrontViewers);
  const screenAspectRef = useRef(screenAspect);
  const screenSceneRef = useRef(screenScene);
  const studioRef = useRef(studio);
  const filmTitleRef = useRef(filmTitle);
  const tourActiveRef = useRef(tourActive);
  const interactiveRef = useRef(interactive);
  const onSelectRef = useRef(onSelectSeat);
  const onViewModeChangeRef = useRef(onViewModeChange);
  const onTourEndRef = useRef(onTourEnd);
  const onSceneReadyRef = useRef(onSceneReady);
  const hoveredIdRef = useRef<string | null>(null);

  const isSplitRunning = Boolean(splitCompareActive && compareSeat && viewMode === "pov");

  seatsRef.current = seats;
  selectedIdRef.current = selectedSeat?.id ?? null;
  selectedIdsSetRef.current = new Set(
    selectedSeatIds && selectedSeatIds.length > 0
      ? selectedSeatIds
      : selectedSeat
        ? [selectedSeat.id]
        : []
  );
  compareIdRef.current = compareSeat?.id ?? null;
  splitActiveRef.current = isSplitRunning;
  splitRatioRef.current = splitRatio;
  occupiedRef.current = occupiedIds;
  viewModeRef.current = viewMode;
  houseLightsRef.current = houseLightsOn;
  heatmapRef.current = heatmapMode;
  frontViewersRef.current = showFrontViewers;
  screenAspectRef.current = screenAspect;
  screenSceneRef.current = screenScene;
  studioRef.current = studio;
  filmTitleRef.current = filmTitle;
  tourActiveRef.current = tourActive;
  interactiveRef.current = interactive;
  onSelectRef.current = onSelectSeat;
  onViewModeChangeRef.current = onViewModeChange;
  onTourEndRef.current = onTourEnd;
  onSceneReadyRef.current = onSceneReady;

  const tourStartMsRef = useRef<number | null>(null);
  useEffect(() => {
    if (tourActive) {
      tourStartMsRef.current = performance.now();
    } else {
      tourStartMsRef.current = null;
    }
  }, [tourActive]);

  const camTargetPos = useRef(new THREE.Vector3(6, 13.5, 19.5));
  const camTargetLook = useRef(new THREE.Vector3(0, 2.2, 6.2));
  const orbitSpherical = useRef({ theta: 0.34, phi: 0.96, radius: 19.5 });
  const topdownOffset = useRef({ yaw: 0.24, pitch: 0.0 });
  const povAngles = useRef({ yaw: 0, pitch: 0 });

  useEffect(() => {
    povAngles.current = { yaw: 0, pitch: 0 };
    setLookOffset({ yaw: 0, pitch: 0 });
  }, [selectedSeat?.id, studio.id]);

  // Esc key or browser fullscreenchange sync for Fullscreen Cinema Mode
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setCinemaFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && cinemaFullscreen) {
        setCinemaFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [cinemaFullscreen]);

  const handleToggleFullscreen = () => {
    const next = !cinemaFullscreen;
    setCinemaFullscreen(next);
    if (next && frameRef.current?.requestFullscreen) {
      frameRef.current.requestFullscreen().catch(() => {
        // CSS fixed fullscreen fallback stays active even if native Fullscreen API is blocked
      });
    } else if (!next && document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const currentStudio = studioRef.current;
    const initialSeats = seatsRef.current;

    setWebglError(null);
    setSceneReady(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setWebglError("Browser atau GPU tidak mendukung WebGL untuk pratinjau 3D.");
      return;
    }

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    renderer.domElement.className = "viewport-canvas";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070609");
    scene.fog = new THREE.FogExp2("#070609", 0.014);

    const camera = new THREE.PerspectiveCamera(58, initW / initH, 0.1, 140);
    const compareCamera = new THREE.PerspectiveCamera(58, initW / initH, 0.1, 140);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const aisleGapM = currentStudio.seatStyle === "standard" ? 0.95 : 1.15;
    const roomWidth = Math.max(
      14.8,
      currentStudio.cols * currentStudio.seatPitchM +
        currentStudio.aisleAfterCols.length * aisleGapM +
        4.4
    );
    const roomDepth = currentStudio.firstRowDistM + currentStudio.rows * currentStudio.rowPitchM + 4.0;
    const roomHeight = Math.max(10.5, currentStudio.screenBottomY + currentStudio.screenHeightM + 2.6);

    const ambientLight = new THREE.AmbientLight("#b4bcd0", 0.22);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight("#d9e3f5", "#09070a", 0.34);
    scene.add(hemiLight);

    const screenBounceLight = new THREE.PointLight("#dce4f2", 26, 48, 1.25);
    screenBounceLight.position.set(
      0,
      currentStudio.screenBottomY + currentStudio.screenHeightM * 0.56,
      3.4
    );
    scene.add(screenBounceLight);

    // Soft forward grazing light from screen onto rounded velvet seat tops
    const screenRimLight = new THREE.DirectionalLight("#e6e2d8", 1.15);
    screenRimLight.position.set(0, currentStudio.screenBottomY + currentStudio.screenHeightM * 0.85, 0.6);
    screenRimLight.target.position.set(0, currentStudio.rows * currentStudio.rowRiseM * 0.45, roomDepth * 0.65);
    scene.add(screenRimLight);
    scene.add(screenRimLight.target);

    const houseLightLeft = new THREE.PointLight("#ffe2b5", 0, 42, 1.4);
    houseLightLeft.position.set(-roomWidth * 0.32, roomHeight * 0.72, roomDepth * 0.48);
    scene.add(houseLightLeft);

    const houseLightRight = new THREE.PointLight("#ffe2b5", 0, 42, 1.4);
    houseLightRight.position.set(roomWidth * 0.32, roomHeight * 0.72, roomDepth * 0.48);
    scene.add(houseLightRight);

    const topCutawayLight = new THREE.DirectionalLight("#fff1d6", 0.85);
    topCutawayLight.position.set(5, 22, 14);
    scene.add(topCutawayLight);

    const screenCanvas = document.createElement("canvas");
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenCtx = screenCanvas.getContext("2d");
    const screenTex = track(new THREE.CanvasTexture(screenCanvas));
    screenTex.colorSpace = THREE.SRGBColorSpace;

    const screenGeom = track(buildScreenGeometry(currentStudio));
    const screenMat = track(new THREE.MeshBasicMaterial({ map: screenTex }));
    const screenMesh = new THREE.Mesh(screenGeom, screenMat);
    screenMesh.position.set(
      0,
      currentStudio.screenBottomY + currentStudio.screenHeightM / 2,
      0.14
    );
    scene.add(screenMesh);

    const frameGeom = track(
      new THREE.BoxGeometry(
        currentStudio.screenWidthM + 0.9,
        currentStudio.screenHeightM + 0.75,
        0.14
      )
    );
    const frameMat = track(new THREE.MeshStandardMaterial({ color: "#09080c", roughness: 0.92 }));
    const frameMesh = new THREE.Mesh(frameGeom, frameMat);
    frameMesh.position.set(
      0,
      currentStudio.screenBottomY + currentStudio.screenHeightM / 2,
      0.02
    );
    scene.add(frameMesh);

    const apronGeom = track(new THREE.BoxGeometry(roomWidth - 0.5, 0.55, 2.2));
    const apronMat = track(new THREE.MeshStandardMaterial({ color: "#141118", roughness: 0.86 }));
    const apronMesh = new THREE.Mesh(apronGeom, apronMat);
    apronMesh.position.set(0, 0.275, 1.15);
    scene.add(apronMesh);

    const footlightGeom = track(new THREE.BoxGeometry(currentStudio.screenWidthM + 0.4, 0.045, 0.08));
    const footlightMat = track(new THREE.MeshBasicMaterial({ color: currentStudio.wallAccentHex }));
    const footlightMesh = new THREE.Mesh(footlightGeom, footlightMat);
    footlightMesh.position.set(0, 0.56, 2.22);
    scene.add(footlightMesh);

    const velvetBump = track(createVelvetBumpTexture());

    const curtainMat = track(
      new THREE.MeshStandardMaterial({
        color: currentStudio.curtainHex,
        roughness: 0.92,
        metalness: 0.03,
        bumpMap: velvetBump,
        bumpScale: 0.04,
      })
    );
    const curtainSideW = Math.max(1.4, (roomWidth - currentStudio.screenWidthM) / 2);
    const pleatCount = 5;
    const pleatGeom = track(new THREE.CylinderGeometry(0.24, 0.24, roomHeight, 10));
    for (const side of [-1, 1]) {
      const startX = side * (currentStudio.screenWidthM / 2 + 0.45);
      for (let p = 0; p < pleatCount; p++) {
        const pleat = new THREE.Mesh(pleatGeom, curtainMat);
        const offsetX = side * ((p / pleatCount) * (curtainSideW - 0.3));
        pleat.position.set(startX + offsetX, roomHeight / 2, 0.32 + (p % 2) * 0.06);
        scene.add(pleat);
      }
    }

    const floorGeom = track(new THREE.PlaneGeometry(roomWidth, roomDepth));
    const floorMat = track(new THREE.MeshStandardMaterial({ color: "#120f16", roughness: 0.94 }));
    const floorMesh = new THREE.Mesh(floorGeom, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -0.01, roomDepth / 2 - 0.2);
    scene.add(floorMesh);

    const wallMat = track(new THREE.MeshStandardMaterial({ color: "#16131c", roughness: 0.92 }));
    const sideWallGeom = track(new THREE.BoxGeometry(0.28, roomHeight, roomDepth));
    const leftWall = new THREE.Mesh(sideWallGeom, wallMat);
    leftWall.position.set(-roomWidth / 2, roomHeight / 2, roomDepth / 2 - 0.2);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeom, wallMat);
    rightWall.position.set(roomWidth / 2, roomHeight / 2, roomDepth / 2 - 0.2);
    scene.add(rightWall);

    const backWallGeom = track(new THREE.BoxGeometry(roomWidth, roomHeight, 0.28));
    const backWall = new THREE.Mesh(backWallGeom, wallMat);
    backWall.position.set(0, roomHeight / 2, roomDepth - 0.2);
    scene.add(backWall);

    const frontWall = new THREE.Mesh(backWallGeom, wallMat);
    frontWall.position.set(0, roomHeight / 2, -0.2);
    scene.add(frontWall);

    const baffleGeom = track(new THREE.BoxGeometry(0.18, roomHeight * 0.72, 0.95));
    const baffleMat = track(new THREE.MeshStandardMaterial({ color: "#211c28", roughness: 0.88 }));
    const sconceFixtureGeom = track(new THREE.BoxGeometry(0.12, 1.55, 0.14));
    const sconceGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: currentStudio.wallAccentHex,
        emissive: currentStudio.wallAccentHex,
        emissiveIntensity: 1.5,
        roughness: 0.35,
      })
    );
    const speakerGeom = track(new THREE.BoxGeometry(0.32, 0.56, 0.38));
    const speakerMat = track(
      new THREE.MeshStandardMaterial({ color: "#0d0c11", roughness: 0.65, metalness: 0.25 })
    );

    const wallSegments = 6;
    for (let i = 0; i < wallSegments; i++) {
      const zPos = 3.2 + (i / (wallSegments - 1)) * (roomDepth - 5.2);
      for (const side of [-1, 1]) {
        const baffle = new THREE.Mesh(baffleGeom, baffleMat);
        baffle.position.set(side * (roomWidth / 2 - 0.22), roomHeight * 0.44, zPos);
        scene.add(baffle);

        const sconce = new THREE.Mesh(sconceFixtureGeom, sconceGlowMat);
        sconce.position.set(side * (roomWidth / 2 - 0.33), 2.5 + i * 0.34, zPos + 0.72);
        scene.add(sconce);

        if (i >= 1) {
          const spk = new THREE.Mesh(speakerGeom, speakerMat);
          spk.position.set(side * (roomWidth / 2 - 0.36), 4.8 + i * 0.28, zPos);
          spk.rotation.z = side * 0.24;
          scene.add(spk);
        }
      }
    }

    const exitTex = track(createExitSignTexture());
    const exitGeom = track(new THREE.BoxGeometry(0.08, 0.36, 0.92));
    const exitMat = track(new THREE.MeshBasicMaterial({ map: exitTex }));
    for (const side of [-1, 1]) {
      const sign = new THREE.Mesh(exitGeom, exitMat);
      sign.position.set(side * (roomWidth / 2 - 0.26), 2.65, 2.3);
      scene.add(sign);
    }

    const boothY = Math.max(roomHeight - 2.1, currentStudio.rows * currentStudio.rowRiseM + 2.8);
    const boothFrameGeom = track(new THREE.BoxGeometry(2.6, 0.95, 0.16));
    const boothFrameMat = track(new THREE.MeshStandardMaterial({ color: "#0b0a0f", roughness: 0.5 }));
    const boothFrame = new THREE.Mesh(boothFrameGeom, boothFrameMat);
    boothFrame.position.set(0, boothY, roomDepth - 0.38);
    scene.add(boothFrame);

    const lensGeom = track(new THREE.CircleGeometry(0.24, 16));
    const lensMat = track(new THREE.MeshBasicMaterial({ color: "#fff1d0" }));
    const lensMesh = new THREE.Mesh(lensGeom, lensMat);
    lensMesh.position.set(0, boothY, roomDepth - 0.48);
    lensMesh.rotation.y = Math.PI;
    scene.add(lensMesh);

    const screenMidY = currentStudio.screenBottomY + currentStudio.screenHeightM / 2;
    const beamStart = new THREE.Vector3(0, boothY, roomDepth - 0.55);
    const beamEnd = new THREE.Vector3(0, screenMidY, 0.5);
    const beamLen = beamStart.distanceTo(beamEnd);
    const beamGeom = track(
      new THREE.ConeGeometry(currentStudio.screenWidthM * 0.36, beamLen, 20, 1, true)
    );
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: "#f5d79b",
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beamMesh = new THREE.Mesh(beamGeom, beamMat);
    const beamMid = beamStart.clone().add(beamEnd).multiplyScalar(0.5);
    beamMesh.position.copy(beamMid);
    beamMesh.lookAt(beamEnd);
    beamMesh.rotateX(-Math.PI / 2);
    scene.add(beamMesh);

    const ceilingGroup = new THREE.Group();
    const ceilingSlabGeom = track(new THREE.BoxGeometry(roomWidth, 0.25, roomDepth));
    const ceilingSlabMat = track(new THREE.MeshStandardMaterial({ color: "#0c0a10", roughness: 0.95 }));
    const ceilingSlab = new THREE.Mesh(ceilingSlabGeom, ceilingSlabMat);
    ceilingSlab.position.set(0, roomHeight, roomDepth / 2 - 0.2);
    ceilingGroup.add(ceilingSlab);

    const ribGeom = track(new THREE.BoxGeometry(roomWidth - 0.8, 0.32, 0.45));
    const ribMat = track(new THREE.MeshStandardMaterial({ color: "#191520", roughness: 0.9 }));
    const atmosPodGeom = track(new THREE.BoxGeometry(0.46, 0.22, 0.46));
    for (let z = 2.6; z < roomDepth - 1.8; z += 2.6) {
      const rib = new THREE.Mesh(ribGeom, ribMat);
      rib.position.set(0, roomHeight - 0.25, z);
      ceilingGroup.add(rib);

      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(atmosPodGeom, speakerMat);
        pod.position.set(side * (roomWidth * 0.22), roomHeight - 0.42, z);
        ceilingGroup.add(pod);
      }
    }
    scene.add(ceilingGroup);

    const riserMat = track(new THREE.MeshStandardMaterial({ color: "#1a1622", roughness: 0.9 }));
    const carpetMat = track(new THREE.MeshStandardMaterial({ color: "#3d121c", roughness: 0.95 }));
    const stepLedMat = track(new THREE.MeshBasicMaterial({ color: "#e5a93c" }));

    const rawColX: number[] = [];
    const aisleCentersX: number[] = [];
    let cursor = 0;
    for (let col = 1; col <= currentStudio.cols; col++) {
      rawColX.push(cursor);
      cursor += currentStudio.seatPitchM;
      if (currentStudio.aisleAfterCols.includes(col)) {
        aisleCentersX.push(cursor + aisleGapM / 2 - currentStudio.seatPitchM / 2);
        cursor += aisleGapM;
      }
    }
    const xCenterOffset = rawColX[rawColX.length - 1] / 2;
    const finalAisleXs = aisleCentersX.map((ax) => ax - xCenterOffset);

    const ledStripSideGeom = track(new THREE.BoxGeometry(0.16, 0.028, 0.32));
    const ledStripAisleGeom = track(new THREE.BoxGeometry(aisleGapM - 0.12, 0.026, 0.05));
    const markerPlateGeom = track(new THREE.PlaneGeometry(0.24, 0.24));

    for (let r = 0; r < currentStudio.rows; r++) {
      const rowLetter = String.fromCharCode(65 + r);
      const z = currentStudio.firstRowDistM + r * currentStudio.rowPitchM;
      const y = r * currentStudio.rowRiseM;
      const riserHeight = y + 0.18;
      const riserGeom = track(
        new THREE.BoxGeometry(roomWidth - 0.7, riserHeight, currentStudio.rowPitchM + 0.02)
      );
      const riser = new THREE.Mesh(riserGeom, riserMat);
      riser.position.set(0, riserHeight / 2 - 0.18, z);
      scene.add(riser);

      for (const side of [-1, 1]) {
        const sLed = new THREE.Mesh(ledStripSideGeom, stepLedMat);
        sLed.position.set(side * (roomWidth / 2 - 0.85), y + 0.018, z - currentStudio.rowPitchM * 0.42);
        scene.add(sLed);
      }

      const rowTex = track(createRowMarkerTexture(rowLetter));
      const rowMarkerMat = track(new THREE.MeshBasicMaterial({ map: rowTex }));

      for (const ax of finalAisleXs) {
        const carpetGeom = track(
          new THREE.BoxGeometry(aisleGapM - 0.04, 0.02, currentStudio.rowPitchM + 0.02)
        );
        const carpet = new THREE.Mesh(carpetGeom, carpetMat);
        carpet.position.set(ax, y + 0.012, z);
        scene.add(carpet);

        const aLed = new THREE.Mesh(ledStripAisleGeom, stepLedMat);
        aLed.position.set(ax, y + 0.028, z - currentStudio.rowPitchM * 0.46);
        scene.add(aLed);

        const plaque = new THREE.Mesh(markerPlateGeom, rowMarkerMat);
        plaque.rotation.x = -Math.PI / 2;
        plaque.position.set(ax, y + 0.032, z - currentStudio.rowPitchM * 0.24);
        scene.add(plaque);
      }
    }

    const seatCount = initialSeats.length;
    const isRecliner = currentStudio.seatStyle === "recliner";
    const isBed = currentStudio.seatStyle === "bed";

    const seatW = isBed ? 0.84 : isRecliner ? 0.74 : 0.5;
    const cushionD = isBed ? 1.15 : isRecliner ? 0.72 : 0.48;
    const backTilt = isBed ? -0.28 : isRecliner ? -0.22 : -0.15;

    // Sculpted plush rounded cinema seat anatomy (no boxy sharp corners)
    const cushionGeom = track(
      new RoundedBoxGeometry(seatW, isBed ? 0.24 : 0.16, cushionD, 4, isBed ? 0.075 : 0.055)
    );
    const backGeom = track(
      new RoundedBoxGeometry(seatW * 1.04, 0.64, 0.18, 5, 0.07)
    );
    const headrestGeom = track(
      new RoundedBoxGeometry(seatW * 1.02, 0.28, 0.21, 5, 0.095)
    );
    const armGeom = track(
      new RoundedBoxGeometry(isRecliner ? 0.13 : 0.08, 0.11, cushionD * 0.86, 3, 0.036)
    );
    const pedestalGeom = track(
      isBed
        ? new RoundedBoxGeometry(seatW * 0.82, 0.34, 0.32, 3, 0.04)
        : new THREE.CylinderGeometry(0.065, 0.095, 0.34, 12)
    );

    const velvetSheenColor = isRecliner
      ? new THREE.Color("#b88d68")
      : currentStudio.id === "xxi-imax"
        ? new THREE.Color("#6e8ec4")
        : new THREE.Color("#e46b68");

    const plushMat = track(
      new THREE.MeshPhysicalMaterial({
        roughness: isRecliner ? 0.58 : 0.86,
        metalness: 0.0,
        sheen: isRecliner ? 0.35 : 1.0,
        sheenRoughness: isRecliner ? 0.55 : 0.44,
        sheenColor: velvetSheenColor,
        bumpMap: velvetBump,
        bumpScale: isRecliner ? 0.012 : 0.022,
      })
    );
    const frameHardwareMat = track(
      new THREE.MeshStandardMaterial({
        color: isRecliner ? "#261c16" : "#121216",
        roughness: 0.46,
        metalness: 0.35,
      })
    );

    const cushionInst = new THREE.InstancedMesh(cushionGeom, plushMat, seatCount);
    const backInst = new THREE.InstancedMesh(backGeom, plushMat, seatCount);
    const headrestInst = new THREE.InstancedMesh(headrestGeom, plushMat, seatCount);
    const armLeftInst = new THREE.InstancedMesh(armGeom, frameHardwareMat, seatCount);
    const armRightInst = new THREE.InstancedMesh(armGeom, frameHardwareMat, seatCount);
    const pedestalInst = new THREE.InstancedMesh(pedestalGeom, frameHardwareMat, seatCount);

    const dummy = new THREE.Object3D();
    initialSeats.forEach((seat, idx) => {
      const vipScale = seat.isVip && currentStudio.seatStyle === "standard" ? 1.08 : 1.0;

      dummy.position.set(seat.x, seat.y + 0.18, seat.z + 0.04);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pedestalInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(seat.x, seat.y + 0.41, seat.z - (isBed ? 0.25 : 0));
      dummy.rotation.set(-0.04, 0, 0);
      dummy.scale.set(vipScale, 1, vipScale);
      dummy.updateMatrix();
      cushionInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(seat.x, seat.y + 0.73, seat.z + (isBed ? 0.28 : 0.21));
      dummy.rotation.set(backTilt, 0, 0);
      dummy.scale.set(vipScale, 1, 1);
      dummy.updateMatrix();
      backInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(seat.x, seat.y + 1.01, seat.z + (isBed ? 0.33 : 0.24));
      dummy.rotation.set(backTilt * 0.55, 0, 0);
      dummy.scale.set(vipScale, 1, 1);
      dummy.updateMatrix();
      headrestInst.setMatrixAt(idx, dummy.matrix);

      const armOffset = seatW / 2 + (isRecliner ? 0.05 : 0.025);
      dummy.position.set(seat.x - armOffset, seat.y + 0.54, seat.z + 0.02);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      armLeftInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(seat.x + armOffset, seat.y + 0.54, seat.z + 0.02);
      dummy.updateMatrix();
      armRightInst.setMatrixAt(idx, dummy.matrix);
    });

    [cushionInst, backInst, headrestInst, armLeftInst, armRightInst, pedestalInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
    });

    const viewerMat = track(
      new THREE.MeshStandardMaterial({ color: "#121017", roughness: 0.85, metalness: 0.04 })
    );
    const headGeom = track(new THREE.SphereGeometry(0.115, 12, 10));
    const torsoGeom = track(new THREE.BoxGeometry(0.36, 0.38, 0.2));
    const headInst = new THREE.InstancedMesh(headGeom, viewerMat, seatCount);
    const torsoInst = new THREE.InstancedMesh(torsoGeom, viewerMat, seatCount);
    headInst.visible = false;
    torsoInst.visible = false;
    scene.add(headInst);
    scene.add(torsoInst);

    function updateViewerSilhouettes() {
      const show = frontViewersRef.current;
      headInst.visible = show;
      torsoInst.visible = show;
      if (!show) return;

      const allSeats = seatsRef.current;
      const occ = occupiedRef.current;
      const selSeat = allSeats.find((s) => s.id === selectedIdRef.current);
      const cmpSeat = allSeats.find((s) => s.id === compareIdRef.current);

      for (let i = 0; i < allSeats.length; i++) {
        const s = allSeats[i];
        const inFrontOfSelected =
          selSeat !== undefined &&
          s.rowIndex === selSeat.rowIndex - 1 &&
          Math.abs(s.colNumber - selSeat.colNumber) <= 1;
        const inFrontOfCompare =
          splitActiveRef.current &&
          cmpSeat !== undefined &&
          s.rowIndex === cmpSeat.rowIndex - 1 &&
          Math.abs(s.colNumber - cmpSeat.colNumber) <= 1;
        const shouldRender =
          (occ.has(s.id) || inFrontOfSelected || inFrontOfCompare) &&
          !selectedIdsSetRef.current.has(s.id) &&
          s.id !== compareIdRef.current;

        if (shouldRender) {
          dummy.position.set(s.x, s.y + 1.18, s.z + 0.04);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1.12, 1);
          dummy.updateMatrix();
          headInst.setMatrixAt(i, dummy.matrix);

          dummy.position.set(s.x, s.y + 0.84, s.z + 0.06);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          torsoInst.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.position.set(0, -20, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
          dummy.updateMatrix();
          headInst.setMatrixAt(i, dummy.matrix);
          torsoInst.setMatrixAt(i, dummy.matrix);
        }
      }
      headInst.instanceMatrix.needsUpdate = true;
      torsoInst.instanceMatrix.needsUpdate = true;
    }

    const baseUpholstery = new THREE.Color(
      currentStudio.seatStyle === "standard" && currentStudio.id !== "xxi-imax"
        ? "#8f151b"
        : currentStudio.seatUpholsteryHex
    );
    const colorVip = new THREE.Color("#5c3f26");
    const colorSweet = baseUpholstery.clone().lerp(new THREE.Color("#f5c45e"), 0.26);
    const colorOccupied = new THREE.Color("#221d23");
    const colorSelected = new THREE.Color("#f5c45e");
    const colorCompanion = new THREE.Color("#d9a94e");
    const colorCompare = new THREE.Color("#f5f5f7");
    const colorHover = new THREE.Color("#f5f5f7");
    const headBaseTint = baseUpholstery.clone().multiplyScalar(1.12);

    const heatBest = new THREE.Color("#34d399");
    const heatMid = new THREE.Color("#f5c45e");
    const heatBad = new THREE.Color("#d93829");

    function updateSeatColors() {
      const selId = selectedIdRef.current;
      const selSet = selectedIdsSetRef.current;
      const cmpId = compareIdRef.current;
      const occ = occupiedRef.current;
      const hovId = hoveredIdRef.current;
      const allSeats = seatsRef.current;
      const isHeat = heatmapRef.current;
      const isRealisticPov = viewModeRef.current === "pov" && !isHeat;

      for (let i = 0; i < allSeats.length; i++) {
        const s = allSeats[i];
        let c: THREE.Color;
        let hc: THREE.Color;

        if (isHeat) {
          if (occ.has(s.id)) {
            c = colorOccupied;
            hc = colorOccupied;
          } else if (s.comfortScore >= 82) {
            c = heatBest;
            hc = heatBest;
          } else if (s.comfortScore >= 64) {
            c = heatMid;
            hc = heatMid;
          } else {
            c = heatBad;
            hc = heatBad;
          }
        } else if (isRealisticPov) {
          // Authentic plush cinema velvet in first-person POV without jarring HUD-colored seats
          c = s.isVip && currentStudio.seatStyle === "standard" ? colorVip : baseUpholstery;
          hc = s.isVip && currentStudio.seatStyle === "standard" ? colorVip.clone().multiplyScalar(1.14) : headBaseTint;
        } else {
          c = s.isVip ? colorVip : baseUpholstery;
          hc = s.isVip ? new THREE.Color("#c89b52") : headBaseTint;
          if (s.zone === "sweet-spot" && !occ.has(s.id)) {
            c = colorSweet;
            hc = new THREE.Color("#e8b85c");
          }
          if (occ.has(s.id)) {
            c = colorOccupied;
            hc = colorOccupied;
          }
        }

        if (s.id === hovId && !occ.has(s.id)) {
          c = colorHover;
          hc = colorHover;
        }
        if (s.id === cmpId && !isRealisticPov) {
          c = colorCompare;
          hc = colorCompare;
        }
        if (selSet.has(s.id) && !isRealisticPov) {
          c = s.id === selId ? colorSelected : colorCompanion;
          hc = s.id === selId ? colorHover : colorCompanion;
        }

        cushionInst.setColorAt(i, c);
        backInst.setColorAt(i, c);
        headrestInst.setColorAt(i, hc);
      }

      if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
      if (backInst.instanceColor) backInst.instanceColor.needsUpdate = true;
      if (headrestInst.instanceColor) headrestInst.instanceColor.needsUpdate = true;
    }

    const focusZ = currentStudio.firstRowDistM + currentStudio.rows * currentStudio.rowPitchM * 0.45;
    if (viewModeRef.current === "intro") {
      camera.position.set(-7.5, 9.5, roomDepth * 0.78);
      camera.lookAt(0, screenMidY * 0.72, 2.2);
    } else if (viewModeRef.current === "topdown") {
      camera.position.set(5.4, 15.8, roomDepth * 0.96);
      camera.lookAt(0, 2.1, focusZ * 0.76);
    } else if (viewModeRef.current === "pov") {
      const initSeat =
        initialSeats.find((s) => s.id === selectedIdRef.current) ??
        initialSeats[Math.floor(initialSeats.length / 2)];
      if (initSeat) {
        camera.position.set(initSeat.x, initSeat.eyeY, initSeat.z);
        camera.lookAt(0, screenMidY, 0);
      }
    } else {
      camera.position.set(6, 9.2, 19.5);
      camera.lookAt(0, 3.2, 4.5);
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragging = false;
    let movedPx = 0;
    let lastX = 0;
    let lastY = 0;

    function getHoveredInstance(clientX: number, clientY: number): number | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects([headrestInst, backInst, cushionInst], false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        return hits[0].instanceId;
      }
      return null;
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      dragging = true;
      movedPx = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactiveRef.current) return;

      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedPx += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;

        if (viewModeRef.current === "orbit") {
          orbitSpherical.current.theta = Math.max(
            -1.25,
            Math.min(1.25, orbitSpherical.current.theta - dx * 0.006)
          );
          orbitSpherical.current.phi = Math.max(
            0.3,
            Math.min(1.42, orbitSpherical.current.phi - dy * 0.005)
          );
        } else if (viewModeRef.current === "topdown") {
          topdownOffset.current.yaw = Math.max(
            -0.65,
            Math.min(0.65, topdownOffset.current.yaw - dx * 0.004)
          );
          topdownOffset.current.pitch = Math.max(
            -0.25,
            Math.min(0.28, topdownOffset.current.pitch - dy * 0.003)
          );
        } else if (viewModeRef.current === "pov") {
          povAngles.current.yaw = Math.max(-0.88, Math.min(0.88, povAngles.current.yaw - dx * 0.0035));
          povAngles.current.pitch = Math.max(
            -0.45,
            Math.min(0.55, povAngles.current.pitch - dy * 0.0035)
          );
          setLookOffset({ ...povAngles.current });
        }
        return;
      }

      if (splitActiveRef.current) {
        renderer.domElement.style.cursor = "grab";
        return;
      }

      const hitIdx = getHoveredInstance(e.clientX, e.clientY);
      const seat = hitIdx !== null ? seatsRef.current[hitIdx] ?? null : null;
      hoveredIdRef.current = seat?.id ?? null;
      setHoveredSeat(seat);
      renderer.domElement.style.cursor =
        seat && !occupiedRef.current.has(seat.id) ? "pointer" : "grab";
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      const wasClick = dragging && movedPx < 6;
      dragging = false;
      if (!wasClick || splitActiveRef.current) return;

      const hitIdx = getHoveredInstance(e.clientX, e.clientY);
      if (hitIdx !== null) {
        const seat = seatsRef.current[hitIdx];
        if (seat && !occupiedRef.current.has(seat.id)) {
          onSelectRef.current(seat.id);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!interactiveRef.current || viewModeRef.current !== "orbit") return;
      e.preventDefault();
      orbitSpherical.current.radius = Math.max(
        7.5,
        Math.min(30, orbitSpherical.current.radius + e.deltaY * 0.012)
      );
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    let viewW = initW;
    let viewH = initH;
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      viewW = Math.max(1, container.clientWidth);
      viewH = Math.max(1, container.clientHeight);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      compareCamera.aspect = viewW / viewH;
      compareCamera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH);
    });
    resizeObserver.observe(container);

    const bounceColors: Record<ProjectionSceneMode, THREE.Color> = {
      cinematic: new THREE.Color("#cfd9eb"),
      countdown: new THREE.Color("#e8dcba"),
      subtitles: new THREE.Color("#7ca8eb"),
      contrast: new THREE.Color("#e66858"),
      "imax-grid": new THREE.Color("#e8e4dc"),
    };

    if (capturePovRef) {
      capturePovRef.current = () => {
        const activeSeat =
          seatsRef.current.find((s) => s.id === selectedIdRef.current) ??
          seatsRef.current[Math.floor(seatsRef.current.length / 2)];
        if (!activeSeat) return null;

        const prevCeiling = ceilingGroup.visible;
        const prevPos = camera.position.clone();
        const prevQuat = camera.quaternion.clone();

        ceilingGroup.visible = true;
        camera.position.set(activeSeat.x, activeSeat.eyeY, activeSeat.z);
        camera.lookAt(0, screenMidY, 0);
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, viewW, viewH);
        renderer.render(scene, camera);

        const dataUrl = renderer.domElement.toDataURL("image/png");

        ceilingGroup.visible = prevCeiling;
        camera.position.copy(prevPos);
        camera.quaternion.copy(prevQuat);
        renderer.render(scene, camera);
        return dataUrl;
      };
    }

    let rafId = 0;
    const startMs = performance.now();
    let lastCanvasDrawMs = 0;
    let announcedReady = false;

    const animate = (nowMs: number) => {
      rafId = requestAnimationFrame(animate);
      const tSec = (nowMs - startMs) / 1000;

      if (screenCtx && nowMs - lastCanvasDrawMs > 42) {
        lastCanvasDrawMs = nowMs;
        drawProjectionFrame(
          screenCtx,
          screenCanvas.width,
          screenCanvas.height,
          tSec,
          studioRef.current,
          screenAspectRef.current,
          screenSceneRef.current,
          filmTitleRef.current
        );
        screenTex.needsUpdate = true;
      }

      const mode = viewModeRef.current;
      const inTour = tourActiveRef.current && tourStartMsRef.current !== null;
      const isElevatedView = !inTour && (mode === "topdown" || mode === "intro");
      ceilingGroup.visible = !isElevatedView;
      beamMesh.visible = !isElevatedView && !houseLightsRef.current;

      const lightsTarget = houseLightsRef.current ? 52 : isElevatedView ? 18 : 2;
      const ambTarget = houseLightsRef.current ? 0.98 : isElevatedView ? 0.68 : 0.34;
      const topFillTarget = isElevatedView ? 1.05 : houseLightsRef.current ? 0.4 : 0.08;

      houseLightLeft.intensity += (lightsTarget - houseLightLeft.intensity) * 0.1;
      houseLightRight.intensity += (lightsTarget - houseLightRight.intensity) * 0.1;
      ambientLight.intensity += (ambTarget - ambientLight.intensity) * 0.1;
      topCutawayLight.intensity += (topFillTarget - topCutawayLight.intensity) * 0.1;

      const targetBounceCol = bounceColors[screenSceneRef.current] ?? bounceColors.cinematic;
      screenBounceLight.color.lerp(targetBounceCol, 0.08);
      screenBounceLight.intensity = houseLightsRef.current
        ? 10
        : 24 + Math.sin(tSec * 1.4) * 2.4;
      screenRimLight.intensity = houseLightsRef.current ? 0.45 : isElevatedView ? 0.65 : 1.35;

      updateSeatColors();
      updateViewerSilhouettes();

      const activeSeat =
        seatsRef.current.find((s) => s.id === selectedIdRef.current) ??
        seatsRef.current[Math.floor(seatsRef.current.length / 2)];
      const cmpSeat = seatsRef.current.find((s) => s.id === compareIdRef.current) ?? null;

      if (inTour && activeSeat && tourStartMsRef.current !== null) {
        // 7-second scripted camera glide: rear projection booth -> carpeted aisle -> drop into active seat POV
        const elapsedTour = (nowMs - tourStartMsRef.current) / 1000;
        const durationTour = 7.0;
        const p = Math.min(1, elapsedTour / durationTour);
        const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

        const aisleX = finalAisleXs[0] ?? 0;
        const startPos = new THREE.Vector3(aisleX * 0.35, boothY - 0.5, roomDepth - 1.4);
        const midPos = new THREE.Vector3(aisleX, activeSeat.y + 1.85, Math.max(activeSeat.z + 2.5, focusZ));
        const endPos = new THREE.Vector3(activeSeat.x, activeSeat.eyeY, activeSeat.z);

        if (ease < 0.48) {
          const u = ease / 0.48;
          camTargetPos.current.lerpVectors(startPos, midPos, u);
        } else {
          const u = (ease - 0.48) / 0.52;
          camTargetPos.current.lerpVectors(midPos, endPos, u);
        }
        camTargetLook.current.set(0, screenMidY, 0.4);

        if (p >= 1) {
          tourActiveRef.current = false;
          tourStartMsRef.current = null;
          onViewModeChangeRef.current("pov");
          onTourEndRef.current?.();
        }
      } else if (mode === "intro") {
        const sweepAngle = -0.35 + Math.sin(tSec * 0.7) * 0.35;
        const radius = Math.max(16.5, roomDepth * 0.92);
        camTargetLook.current.set(0, screenMidY * 0.58, focusZ * 0.65);
        camTargetPos.current.set(
          Math.sin(sweepAngle) * radius * 0.62,
          12.4 + Math.sin(tSec * 0.9) * 0.6,
          focusZ * 0.6 + Math.cos(sweepAngle) * radius * 0.78
        );
      } else if (mode === "topdown") {
        const tdDist = Math.max(16.5, roomDepth * 1.05);
        const yaw = topdownOffset.current.yaw;
        const elevation = 15.4 + topdownOffset.current.pitch * 8;
        camTargetLook.current.set(0, 1.6, focusZ * 0.72);
        camTargetPos.current.set(
          Math.sin(yaw) * tdDist * 0.68,
          Math.max(10.2, elevation),
          focusZ * 0.5 + Math.cos(yaw) * tdDist * 0.76
        );
      } else if (mode === "pov" && activeSeat) {
        camTargetPos.current.set(activeSeat.x, activeSeat.eyeY, activeSeat.z);
        const baseYaw = Math.atan2(-activeSeat.x, -activeSeat.z);
        const distHoriz = Math.hypot(activeSeat.x, activeSeat.z);
        const basePitch = Math.atan2(screenMidY - activeSeat.eyeY, distHoriz);

        const yaw = baseYaw + povAngles.current.yaw;
        const pitch = basePitch + povAngles.current.pitch;
        const lookDist = 10;
        camTargetLook.current.set(
          activeSeat.x + Math.sin(yaw) * Math.cos(pitch) * lookDist,
          activeSeat.eyeY + Math.sin(pitch) * lookDist,
          activeSeat.z + Math.cos(yaw) * Math.cos(pitch) * lookDist
        );
      } else {
        const { theta, phi, radius } = orbitSpherical.current;
        camTargetLook.current.set(0, currentStudio.screenBottomY + 1.9, focusZ * 0.62);
        camTargetPos.current.set(
          camTargetLook.current.x + radius * Math.sin(phi) * Math.sin(theta),
          Math.max(1.5, camTargetLook.current.y + radius * Math.cos(phi)),
          camTargetLook.current.z + radius * Math.sin(phi) * Math.cos(theta)
        );
      }

      camera.position.lerp(camTargetPos.current, 0.12);
      const currentLook = new THREE.Vector3(0, 0, -1)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      currentLook.lerp(camTargetLook.current, 0.15);
      camera.lookAt(currentLook);

      if (splitActiveRef.current && cmpSeat && mode === "pov") {
        // Dual-camera scissor rendering for live Before/After 2-POV visual comparison
        const splitPx = Math.round(viewW * splitRatioRef.current);

        // Position second camera directly at compareSeat eye level with identical glance offset
        compareCamera.position.set(cmpSeat.x, cmpSeat.eyeY, cmpSeat.z);
        const cBaseYaw = Math.atan2(-cmpSeat.x, -cmpSeat.z);
        const cDistH = Math.hypot(cmpSeat.x, cmpSeat.z);
        const cBasePitch = Math.atan2(screenMidY - cmpSeat.eyeY, cDistH);
        const cYaw = cBaseYaw + povAngles.current.yaw;
        const cPitch = cBasePitch + povAngles.current.pitch;
        compareCamera.lookAt(
          cmpSeat.x + Math.sin(cYaw) * Math.cos(cPitch) * 10,
          cmpSeat.eyeY + Math.sin(cPitch) * 10,
          cmpSeat.z + Math.cos(cYaw) * Math.cos(cPitch) * 10
        );

        renderer.setScissorTest(true);
        renderer.setViewport(0, 0, viewW, viewH);

        // Left half: active POV seat
        renderer.setScissor(0, 0, splitPx, viewH);
        renderer.render(scene, camera);

        // Right half: compare POV seat
        renderer.setScissor(splitPx, 0, viewW - splitPx, viewH);
        renderer.render(scene, compareCamera);

        renderer.setScissorTest(false);
      } else {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, viewW, viewH);
        renderer.render(scene, camera);
      }

      if (!announcedReady) {
        announcedReady = true;
        setSceneReady(true);
        onSceneReadyRef.current?.();
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("wheel", onWheel);
      if (capturePovRef) capturePovRef.current = null;
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [studio.id]);

  const handleResetLook = () => {
    povAngles.current = { yaw: 0, pitch: 0 };
    setLookOffset({ yaw: 0, pitch: 0 });
  };

  const povMoved = Math.abs(lookOffset.yaw) > 0.02 || Math.abs(lookOffset.pitch) > 0.02;

  const modeLabel = tourActive
    ? `TUR SINEMATIK -> ${selectedSeat?.id ?? "-"}`
    : isSplitRunning
      ? `SPLIT POV: ${selectedSeat?.id ?? "-"} VS ${compareSeat?.id ?? "-"}`
      : viewMode === "pov"
        ? `POV KURSI ${selectedSeat?.id ?? "-"}`
        : viewMode === "topdown"
          ? "SUDUT ATAS STUDIO"
          : viewMode === "intro"
            ? "MEMUAT STUDIO"
            : "ORBIT 3D";

  const modeHint = isSplitRunning
    ? "Geser garis emas untuk banding pandangan dua kursi"
    : viewMode === "pov"
      ? "Seret untuk menoleh · Panah keyboard untuk geser kursi"
      : viewMode === "topdown"
        ? "Klik kursi mana saja untuk langsung duduk di POV 3D"
        : "Seret untuk putar, scroll untuk zoom, klik kursi untuk duduk";

  return (
    <div
      ref={frameRef}
      className={`viewport-frame ${cinemaFullscreen ? "is-cinema-fullscreen" : ""}`}
      aria-label="Viewport 3D Studio Bioskop"
    >
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {!sceneReady && !webglError && (
        <div className="viewport-state-overlay" role="status">
          <p className="viewport-state-title">Menyiapkan auditorium 3D...</p>
          <p className="viewport-state-sub">
            Merakit layar {studio.screenWidthM.toFixed(1)}m dan {seats.length} kursi{" "}
            {studio.studioName}.
          </p>
        </div>
      )}

      {webglError && (
        <div className="viewport-state-overlay" role="alert">
          <p className="viewport-state-title" style={{ color: "var(--danger-text)" }}>
            Pratinjau 3D tidak dapat dimuat
          </p>
          <p className="viewport-state-sub">{webglError}</p>
        </div>
      )}

      {sceneReady && !webglError && interactive && viewMode !== "intro" && (
        <>
          {!minimalHud && (
            <div className="viewport-hud-top">
              <div className="hud-tag">
                <strong className="hud-tag-mode">{modeLabel}</strong>
                {!compactHud && <span className="hud-tag-hint">{modeHint}</span>}
              </div>

              <div className="hud-controls">
                {viewMode === "pov" && povMoved && (
                  <button type="button" className="btn-hud" onClick={handleResetLook}>
                    Luruskan
                  </button>
                )}
                {!compactHud && compareSeat && onToggleSplitCompare && (
                  <button
                    type="button"
                    className={`btn-hud ${isSplitRunning ? "active" : ""}`}
                    onClick={onToggleSplitCompare}
                  >
                    {isSplitRunning ? "Tutup Split POV" : "Split 2 POV"}
                  </button>
                )}
                <button
                  type="button"
                  className={`btn-hud ${viewMode === "topdown" ? "active" : ""}`}
                  onClick={() => onViewModeChange("topdown")}
                >
                  Sudut Atas
                </button>
                <button
                  type="button"
                  className={`btn-hud ${viewMode === "pov" ? "active" : ""}`}
                  onClick={() => onViewModeChange("pov")}
                >
                  POV Kursi
                </button>
                {!compactHud && (
                  <button
                    type="button"
                    className={`btn-hud ${viewMode === "orbit" ? "active" : ""}`}
                    onClick={() => onViewModeChange("orbit")}
                  >
                    Orbit 3D
                  </button>
                )}
                {!compactHud && (
                  <button
                    type="button"
                    className={`btn-hud ${cinemaFullscreen ? "active" : ""}`}
                    onClick={handleToggleFullscreen}
                  >
                    {cinemaFullscreen ? "Keluar Penuh" : "Layar Penuh"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Interactive Split-Compare Divider Overlay */}
          {isSplitRunning && selectedSeat && compareSeat && (
            <>
              <div
                className="split-divider-line"
                style={{ left: `${splitRatio * 100}%` }}
                aria-hidden="true"
              >
                <span className="split-divider-handle">↔</span>
              </div>

              <input
                type="range"
                min={15}
                max={85}
                step={1}
                value={Math.round(splitRatio * 100)}
                onChange={(e) => setSplitRatio(Number(e.target.value) / 100)}
                className="split-range-overlay"
                aria-label={`Geser pembanding POV antara kursi ${selectedSeat.id} dan kursi ${compareSeat.id}`}
              />

              <div className="split-badge-left">
                KIRI · {selectedSeat.id} ({selectedSeat.distanceM}m · {selectedSeat.comfortScore}/100)
              </div>
              <div className="split-badge-right">
                KANAN · {compareSeat.id} ({compareSeat.distanceM}m · {compareSeat.comfortScore}/100)
              </div>
            </>
          )}

          {heatmapMode && !isSplitRunning && (
            <div className="viewport-heatmap-legend" aria-label="Legenda Heatmap 3D">
              <span>
                <i style={{ background: "#10b981" }} /> Sweet Spot (82+)
              </span>
              <span>
                <i style={{ background: "#e5a93c" }} /> Seimbang (64-81)
              </span>
              <span>
                <i style={{ background: "#d93829" }} /> Dongak / Samping
              </span>
            </div>
          )}

          {hoveredSeat && !isSplitRunning && (
            <div className="viewport-hover-tip">
              <strong>Kursi {hoveredSeat.id}</strong>
              {" · "}
              {hoveredSeat.distanceM} m
              {" · "}
              {occupiedIds.has(hoveredSeat.id)
                ? "Terisi"
                : `${hoveredSeat.comfortScore}/100 · ${zoneLabelId(hoveredSeat.zone)}`}
            </div>
          )}
        </>
      )}
    </div>
  );
}
