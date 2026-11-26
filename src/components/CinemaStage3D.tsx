import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  type CinemaStudioSpec,
  type ComputedSeat,
  zoneLabelId,
} from "../data/studios";

export type CameraViewMode = "intro" | "topdown" | "pov" | "orbit";

interface CinemaStage3DProps {
  studio: CinemaStudioSpec;
  seats: ComputedSeat[];
  selectedSeat: ComputedSeat | null;
  compareSeat: ComputedSeat | null;
  occupiedIds: Set<string>;
  viewMode: CameraViewMode;
  houseLightsOn: boolean;
  compactHud?: boolean;
  interactive?: boolean;
  filmTitle?: string;
  onSelectSeat: (seatId: string) => void;
  onViewModeChange: (mode: CameraViewMode) => void;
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

function drawProjectionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tSec: number,
  studio: CinemaStudioSpec,
  filmTitle?: string
) {
  // Deep matte projection black
  ctx.fillStyle = "#050508";
  ctx.fillRect(0, 0, width, height);

  const barH = studio.screenCurveRadiusM > 0 ? 28 : 48;
  const innerY = barH;
  const innerH = height - barH * 2;

  // Cinematic twilight / warm anamorphic horizon sweep
  const horizonGrad = ctx.createLinearGradient(0, innerY, width, innerY + innerH);
  const pulse = 0.5 + 0.25 * Math.sin(tSec * 0.55);
  horizonGrad.addColorStop(0, "#0b1120");
  horizonGrad.addColorStop(Math.max(0.15, Math.min(0.85, pulse)), "#3b2314");
  horizonGrad.addColorStop(0.72, "#1f1218");
  horizonGrad.addColorStop(1, "#090a10");
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(18, innerY, width - 36, innerH);

  // Subtle moving anamorphic light streak
  const flareX = width * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(tSec * 0.42)));
  const flareY = innerY + innerH * 0.44;
  const flareGrad = ctx.createRadialGradient(flareX, flareY, 8, flareX, flareY, 260);
  flareGrad.addColorStop(0, "rgba(244, 198, 108, 0.32)");
  flareGrad.addColorStop(0.5, "rgba(217, 56, 41, 0.12)");
  flareGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = flareGrad;
  ctx.fillRect(18, innerY, width - 36, innerH);

  // Subtle distant mountain / city silhouette along bottom of frame for depth scale
  ctx.fillStyle = "rgba(8, 8, 12, 0.72)";
  ctx.beginPath();
  ctx.moveTo(18, innerY + innerH);
  ctx.lineTo(18, innerY + innerH * 0.78);
  ctx.lineTo(width * 0.16, innerY + innerH * 0.7);
  ctx.lineTo(width * 0.28, innerY + innerH * 0.76);
  ctx.lineTo(width * 0.45, innerY + innerH * 0.64);
  ctx.lineTo(width * 0.64, innerY + innerH * 0.74);
  ctx.lineTo(width * 0.82, innerY + innerH * 0.66);
  ctx.lineTo(width - 18, innerY + innerH * 0.75);
  ctx.lineTo(width - 18, innerY + innerH);
  ctx.closePath();
  ctx.fill();

  // Horizontal anamorphic lens flare line
  ctx.fillStyle = "rgba(229, 169, 60, 0.22)";
  ctx.fillRect(18, flareY - 1.5, width - 36, 3);

  // Clean architectural framing brackets in corners (not cluttered crosshair)
  ctx.strokeStyle = "rgba(243, 241, 236, 0.28)";
  ctx.lineWidth = 2;
  const pad = 34;
  const brk = 28;
  ctx.beginPath();
  // top-left
  ctx.moveTo(pad, innerY + pad + brk);
  ctx.lineTo(pad, innerY + pad);
  ctx.lineTo(pad + brk, innerY + pad);
  // top-right
  ctx.moveTo(width - pad - brk, innerY + pad);
  ctx.lineTo(width - pad, innerY + pad);
  ctx.lineTo(width - pad, innerY + pad + brk);
  // bottom-left
  ctx.moveTo(pad, innerY + innerH - pad - brk);
  ctx.lineTo(pad, innerY + innerH - pad);
  ctx.lineTo(pad + brk, innerY + innerH - pad);
  // bottom-right
  ctx.moveTo(width - pad - brk, innerY + innerH - pad);
  ctx.lineTo(width - pad, innerY + innerH - pad);
  ctx.lineTo(width - pad, innerY + innerH - pad - brk);
  ctx.stroke();

  const cx = width / 2;
  const cy = innerY + innerH * 0.46;

  // Studio display title on projection screen
  ctx.fillStyle = "#f3f1ec";
  ctx.font = "900 44px 'Red Hat Display', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(filmTitle ? filmTitle.toUpperCase() : studio.shortName, cx, cy - 16);

  ctx.fillStyle = "#e5a93c";
  ctx.font = "700 20px 'Red Hat Text', sans-serif";
  ctx.fillText(
    `${studio.studioName.toUpperCase()}  |  LAYAR ${studio.screenWidthM.toFixed(1)}M x ${studio.screenHeightM.toFixed(1)}M`,
    cx,
    cy + 26
  );

  // Realistic subtitle legibility test bar at bottom of cinema frame
  ctx.fillStyle = "rgba(8, 8, 12, 0.72)";
  ctx.fillRect(cx - 260, innerY + innerH - 54, 520, 34);
  ctx.fillStyle = "#f3f1ec";
  ctx.font = "500 18px 'Red Hat Text', sans-serif";
  ctx.fillText("Cek kenyamanan baca subtitel & sudut leher dari kursi ini.", cx, innerY + innerH - 36);

  // Moving timecode bar in top letterbox
  const prog = ((tSec * 0.08) % 1) * (width - 96);
  ctx.fillStyle = "rgba(229, 169, 60, 0.75)";
  ctx.fillRect(48, barH - 8, prog, 3);
}

export function CinemaStage3D({
  studio,
  seats,
  selectedSeat,
  compareSeat,
  occupiedIds,
  viewMode,
  houseLightsOn,
  compactHud = false,
  interactive = true,
  filmTitle,
  onSelectSeat,
  onViewModeChange,
  onSceneReady,
}: CinemaStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [hoveredSeat, setHoveredSeat] = useState<ComputedSeat | null>(null);
  const [lookOffset, setLookOffset] = useState({ yaw: 0, pitch: 0 });

  const seatsRef = useRef(seats);
  const selectedIdRef = useRef<string | null>(selectedSeat?.id ?? null);
  const compareIdRef = useRef<string | null>(compareSeat?.id ?? null);
  const occupiedRef = useRef(occupiedIds);
  const viewModeRef = useRef(viewMode);
  const houseLightsRef = useRef(houseLightsOn);
  const studioRef = useRef(studio);
  const filmTitleRef = useRef(filmTitle);
  const interactiveRef = useRef(interactive);
  const onSelectRef = useRef(onSelectSeat);
  const onSceneReadyRef = useRef(onSceneReady);
  const hoveredIdRef = useRef<string | null>(null);

  seatsRef.current = seats;
  selectedIdRef.current = selectedSeat?.id ?? null;
  compareIdRef.current = compareSeat?.id ?? null;
  occupiedRef.current = occupiedIds;
  viewModeRef.current = viewMode;
  houseLightsRef.current = houseLightsOn;
  studioRef.current = studio;
  filmTitleRef.current = filmTitle;
  interactiveRef.current = interactive;
  onSelectRef.current = onSelectSeat;
  onSceneReadyRef.current = onSceneReady;

  const camTargetPos = useRef(new THREE.Vector3(6, 13.5, 19.5));
  const camTargetLook = useRef(new THREE.Vector3(0, 2.2, 6.2));
  const orbitSpherical = useRef({ theta: 0.34, phi: 0.96, radius: 19.5 });
  const topdownOffset = useRef({ yaw: 0.24, pitch: 0.0 });
  const povAngles = useRef({ yaw: 0, pitch: 0 });

  useEffect(() => {
    povAngles.current = { yaw: 0, pitch: 0 };
    setLookOffset({ yaw: 0, pitch: 0 });
  }, [selectedSeat?.id, studio.id]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
    scene.fog = new THREE.FogExp2("#070609", 0.015);

    const camera = new THREE.PerspectiveCamera(58, initW / initH, 0.1, 140);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const roomWidth = Math.max(16.6, studio.cols * studio.seatPitchM + studio.aisleAfterCols.length * 0.95 + 4.4);
    const roomDepth = studio.firstRowDistM + studio.rows * studio.rowPitchM + 4.0;
    const roomHeight = Math.max(10.8, studio.screenBottomY + studio.screenHeightM + 2.6);

    // Lighting rig: ambient + screen bounce + warm cinema wall sconces + top overview fill
    const ambientLight = new THREE.AmbientLight("#cfc8dc", 0.42);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight("#ffebd2", "#140e16", 0.35);
    scene.add(hemiLight);

    const screenBounceLight = new THREE.PointLight("#f2be6b", 18, 42, 1.3);
    screenBounceLight.position.set(0, studio.screenBottomY + studio.screenHeightM * 0.5, 3.2);
    scene.add(screenBounceLight);

    const houseLightLeft = new THREE.PointLight("#ffe2b5", 0, 42, 1.4);
    houseLightLeft.position.set(-roomWidth * 0.32, roomHeight * 0.72, roomDepth * 0.48);
    scene.add(houseLightLeft);

    const houseLightRight = new THREE.PointLight("#ffe2b5", 0, 42, 1.4);
    houseLightRight.position.set(roomWidth * 0.32, roomHeight * 0.72, roomDepth * 0.48);
    scene.add(houseLightRight);

    const topCutawayLight = new THREE.DirectionalLight("#fff1d6", 0.85);
    topCutawayLight.position.set(5, 22, 14);
    scene.add(topCutawayLight);

    // Cinema projection screen
    const screenCanvas = document.createElement("canvas");
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenCtx = screenCanvas.getContext("2d");
    const screenTex = track(new THREE.CanvasTexture(screenCanvas));
    screenTex.colorSpace = THREE.SRGBColorSpace;

    const screenGeom = track(buildScreenGeometry(studio));
    const screenMat = track(new THREE.MeshBasicMaterial({ map: screenTex }));
    const screenMesh = new THREE.Mesh(screenGeom, screenMat);
    screenMesh.position.set(0, studio.screenBottomY + studio.screenHeightM / 2, 0.14);
    scene.add(screenMesh);

    // Matte black screen masking border
    const frameGeom = track(new THREE.BoxGeometry(studio.screenWidthM + 0.9, studio.screenHeightM + 0.75, 0.14));
    const frameMat = track(new THREE.MeshStandardMaterial({ color: "#09080c", roughness: 0.92 }));
    const frameMesh = new THREE.Mesh(frameGeom, frameMat);
    frameMesh.position.set(0, studio.screenBottomY + studio.screenHeightM / 2, 0.02);
    scene.add(frameMesh);

    // Raised proscenium front stage apron + warm footlight strip
    const apronGeom = track(new THREE.BoxGeometry(roomWidth - 0.5, 0.55, 2.2));
    const apronMat = track(new THREE.MeshStandardMaterial({ color: "#141118", roughness: 0.86 }));
    const apronMesh = new THREE.Mesh(apronGeom, apronMat);
    apronMesh.position.set(0, 0.275, 1.15);
    scene.add(apronMesh);

    const footlightGeom = track(new THREE.BoxGeometry(studio.screenWidthM + 0.4, 0.045, 0.08));
    const footlightMat = track(new THREE.MeshBasicMaterial({ color: studio.wallAccentHex }));
    const footlightMesh = new THREE.Mesh(footlightGeom, footlightMat);
    footlightMesh.position.set(0, 0.56, 2.22);
    scene.add(footlightMesh);

    // Pleated velvet proscenium curtains framing both sides of the screen
    const curtainMat = track(
      new THREE.MeshStandardMaterial({ color: studio.curtainHex, roughness: 0.9, metalness: 0.04 })
    );
    const curtainSideW = Math.max(1.4, (roomWidth - studio.screenWidthM) / 2);
    const pleatCount = 5;
    const pleatGeom = track(new THREE.CylinderGeometry(0.24, 0.24, roomHeight, 10));
    for (let side of [-1, 1]) {
      const startX = side * (studio.screenWidthM / 2 + 0.45);
      for (let p = 0; p < pleatCount; p++) {
        const pleat = new THREE.Mesh(pleatGeom, curtainMat);
        const offsetX = side * ((p / pleatCount) * (curtainSideW - 0.3));
        pleat.position.set(startX + offsetX, roomHeight / 2, 0.32 + (p % 2) * 0.06);
        scene.add(pleat);
      }
    }

    // Room floor & walls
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

    // Acoustic slatted side panels + XXI-style warm vertical wall sconces
    const baffleGeom = track(new THREE.BoxGeometry(0.18, roomHeight * 0.72, 0.95));
    const baffleMat = track(new THREE.MeshStandardMaterial({ color: "#211c28", roughness: 0.88 }));
    const sconceFixtureGeom = track(new THREE.BoxGeometry(0.12, 1.55, 0.14));
    const sconceGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: studio.wallAccentHex,
        emissive: studio.wallAccentHex,
        emissiveIntensity: 1.5,
        roughness: 0.35,
      })
    );

    const wallSegments = 6;
    for (let i = 0; i < wallSegments; i++) {
      const zPos = 3.2 + (i / (wallSegments - 1)) * (roomDepth - 5.2);
      for (const side of [-1, 1]) {
        const baffle = new THREE.Mesh(baffleGeom, baffleMat);
        baffle.position.set(side * (roomWidth / 2 - 0.22), roomHeight * 0.44, zPos);
        scene.add(baffle);

        // Warm vertical wall sconce every segment
        const sconce = new THREE.Mesh(sconceFixtureGeom, sconceGlowMat);
        sconce.position.set(side * (roomWidth / 2 - 0.33), 2.5 + i * 0.35, zPos + 0.72);
        scene.add(sconce);
      }
    }

    // Glowing green KELUAR (EXIT) signs near front side doors
    const exitTex = track(createExitSignTexture());
    const exitGeom = track(new THREE.BoxGeometry(0.08, 0.36, 0.92));
    const exitMat = track(
      new THREE.MeshBasicMaterial({ map: exitTex })
    );
    for (const side of [-1, 1]) {
      const sign = new THREE.Mesh(exitGeom, exitMat);
      sign.position.set(side * (roomWidth / 2 - 0.26), 2.65, 2.3);
      scene.add(sign);
    }

    // Rear projection booth window + volumetric projector beam
    const boothY = Math.max(roomHeight - 2.1, studio.rows * studio.rowRiseM + 2.8);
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

    // Subtle projector light cone stretching toward screen
    const screenMidY = studio.screenBottomY + studio.screenHeightM / 2;
    const beamStart = new THREE.Vector3(0, boothY, roomDepth - 0.55);
    const beamEnd = new THREE.Vector3(0, screenMidY, 0.5);
    const beamLen = beamStart.distanceTo(beamEnd);
    const beamGeom = track(new THREE.ConeGeometry(studio.screenWidthM * 0.36, beamLen, 20, 1, true));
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

    // Acoustic ceiling group (automatically hidden in elevated topdown cutaway mode!)
    const ceilingGroup = new THREE.Group();
    const ceilingSlabGeom = track(new THREE.BoxGeometry(roomWidth, 0.25, roomDepth));
    const ceilingSlabMat = track(new THREE.MeshStandardMaterial({ color: "#0c0a10", roughness: 0.95 }));
    const ceilingSlab = new THREE.Mesh(ceilingSlabGeom, ceilingSlabMat);
    ceilingSlab.position.set(0, roomHeight, roomDepth / 2 - 0.2);
    ceilingGroup.add(ceilingSlab);

    const ribGeom = track(new THREE.BoxGeometry(roomWidth - 0.8, 0.32, 0.45));
    const ribMat = track(new THREE.MeshStandardMaterial({ color: "#191520", roughness: 0.9 }));
    for (let z = 2.4; z < roomDepth - 1.5; z += 2.6) {
      const rib = new THREE.Mesh(ribGeom, ribMat);
      rib.position.set(0, roomHeight - 0.25, z);
      ceilingGroup.add(rib);
    }
    scene.add(ceilingGroup);

    // Stepped stadium risers + burgundy aisle runner carpets + glowing amber LED step strips
    const riserMat = track(new THREE.MeshStandardMaterial({ color: "#1a1622", roughness: 0.9 }));
    const carpetMat = track(new THREE.MeshStandardMaterial({ color: "#3d121c", roughness: 0.95 }));
    const stepLedMat = track(new THREE.MeshBasicMaterial({ color: "#e5a93c" }));

    // Compute exact aisle X coordinates matching studios.ts
    const aisleGapM = 0.95;
    const rawColX: number[] = [];
    const aisleCentersX: number[] = [];
    let cursor = 0;
    for (let col = 1; col <= studio.cols; col++) {
      rawColX.push(cursor);
      cursor += studio.seatPitchM;
      if (studio.aisleAfterCols.includes(col)) {
        aisleCentersX.push(cursor + aisleGapM / 2 - studio.seatPitchM / 2);
        cursor += aisleGapM;
      }
    }
    const xCenterOffset = rawColX[rawColX.length - 1] / 2;
    const finalAisleXs = aisleCentersX.map((ax) => ax - xCenterOffset);

    const ledStripSideGeom = track(new THREE.BoxGeometry(0.16, 0.028, 0.32));
    const ledStripAisleGeom = track(new THREE.BoxGeometry(0.84, 0.026, 0.05));

    for (let r = 0; r < studio.rows; r++) {
      const z = studio.firstRowDistM + r * studio.rowPitchM;
      const y = r * studio.rowRiseM;
      const riserHeight = y + 0.18;
      const riserGeom = track(new THREE.BoxGeometry(roomWidth - 0.7, riserHeight, studio.rowPitchM + 0.02));
      const riser = new THREE.Mesh(riserGeom, riserMat);
      riser.position.set(0, riserHeight / 2 - 0.18, z);
      scene.add(riser);

      // Side step markers
      for (const side of [-1, 1]) {
        const sLed = new THREE.Mesh(ledStripSideGeom, stepLedMat);
        sLed.position.set(side * (roomWidth / 2 - 0.85), y + 0.018, z - studio.rowPitchM * 0.42);
        scene.add(sLed);
      }

      // Carpeted aisle runners + glowing front-edge step LEDs along each aisle
      for (const ax of finalAisleXs) {
        const carpetGeom = track(new THREE.BoxGeometry(0.92, 0.02, studio.rowPitchM + 0.02));
        const carpet = new THREE.Mesh(carpetGeom, carpetMat);
        carpet.position.set(ax, y + 0.012, z);
        scene.add(carpet);

        const aLed = new THREE.Mesh(ledStripAisleGeom, stepLedMat);
        aLed.position.set(ax, y + 0.028, z - studio.rowPitchM * 0.46);
        scene.add(aLed);
      }
    }

    // Multi-part realistic plush cinema seats via InstancedMesh (5 instanced layers!)
    const seatCount = seats.length;
    const cushionGeom = track(new THREE.BoxGeometry(0.45, 0.14, 0.45));
    const backGeom = track(new THREE.BoxGeometry(0.46, 0.56, 0.12));
    const headrestGeom = track(new THREE.BoxGeometry(0.42, 0.17, 0.15));
    const armGeom = track(new THREE.BoxGeometry(0.065, 0.1, 0.42));
    const pedestalGeom = track(new THREE.BoxGeometry(0.18, 0.36, 0.24));

    const plushMat = track(
      new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.06 })
    );
    const frameHardwareMat = track(
      new THREE.MeshStandardMaterial({ color: "#15141a", roughness: 0.52, metalness: 0.35 })
    );

    const cushionInst = new THREE.InstancedMesh(cushionGeom, plushMat, seatCount);
    const backInst = new THREE.InstancedMesh(backGeom, plushMat, seatCount);
    const headrestInst = new THREE.InstancedMesh(headrestGeom, plushMat, seatCount);
    const armLeftInst = new THREE.InstancedMesh(armGeom, frameHardwareMat, seatCount);
    const armRightInst = new THREE.InstancedMesh(armGeom, frameHardwareMat, seatCount);
    const pedestalInst = new THREE.InstancedMesh(pedestalGeom, frameHardwareMat, seatCount);

    const dummy = new THREE.Object3D();
    seats.forEach((seat, idx) => {
      const vipScale = seat.isVip ? 1.08 : 1.0;

      // Pedestal leg
      dummy.position.set(seat.x, seat.y + 0.18, seat.z + 0.04);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pedestalInst.setMatrixAt(idx, dummy.matrix);

      // Seat cushion
      dummy.position.set(seat.x, seat.y + 0.41, seat.z);
      dummy.rotation.set(-0.04, 0, 0);
      dummy.scale.set(vipScale, 1, vipScale);
      dummy.updateMatrix();
      cushionInst.setMatrixAt(idx, dummy.matrix);

      // Tall plush backrest
      dummy.position.set(seat.x, seat.y + 0.73, seat.z + 0.21);
      dummy.rotation.set(-0.14, 0, 0);
      dummy.scale.set(vipScale, 1, 1);
      dummy.updateMatrix();
      backInst.setMatrixAt(idx, dummy.matrix);

      // Contoured headrest bolster
      dummy.position.set(seat.x, seat.y + 1.03, seat.z + 0.25);
      dummy.rotation.set(-0.08, 0, 0);
      dummy.scale.set(vipScale, 1, 1);
      dummy.updateMatrix();
      headrestInst.setMatrixAt(idx, dummy.matrix);

      // Left & Right armrests
      dummy.position.set(seat.x - 0.255, seat.y + 0.56, seat.z + 0.04);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      armLeftInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(seat.x + 0.255, seat.y + 0.56, seat.z + 0.04);
      dummy.updateMatrix();
      armRightInst.setMatrixAt(idx, dummy.matrix);
    });

    [cushionInst, backInst, headrestInst, armLeftInst, armRightInst, pedestalInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
    });

    // Cinema-authentic seat color coding
    const baseUpholstery = new THREE.Color(studio.seatUpholsteryHex);
    const colorVip = new THREE.Color("#6b4c1e");
    const colorSweet = baseUpholstery.clone().lerp(new THREE.Color("#e5a93c"), 0.34);
    const colorOccupied = new THREE.Color("#231c24");
    const colorSelected = new THREE.Color("#10b981");
    const colorCompare = new THREE.Color("#f59e0b");
    const colorHover = new THREE.Color("#f3f1ec");
    const headBaseTint = baseUpholstery.clone().multiplyScalar(1.16);

    function updateSeatColors() {
      const selId = selectedIdRef.current;
      const cmpId = compareIdRef.current;
      const occ = occupiedRef.current;
      const hovId = hoveredIdRef.current;
      const allSeats = seatsRef.current;

      for (let i = 0; i < allSeats.length; i++) {
        const s = allSeats[i];
        let c = s.isVip ? colorVip : baseUpholstery;
        let hc = s.isVip ? new THREE.Color("#e5a93c") : headBaseTint;

        if (s.zone === "sweet-spot" && !occ.has(s.id)) {
          c = colorSweet;
          hc = new THREE.Color("#e5a93c");
        }
        if (occ.has(s.id)) {
          c = colorOccupied;
          hc = colorOccupied;
        }
        if (s.id === hovId && !occ.has(s.id)) {
          c = colorHover;
          hc = colorHover;
        }
        if (s.id === cmpId) {
          c = colorCompare;
          hc = colorCompare;
        }
        if (s.id === selId) {
          c = colorSelected;
          hc = colorSelected;
        }

        cushionInst.setColorAt(i, c);
        backInst.setColorAt(i, c);
        headrestInst.setColorAt(i, hc);
      }

      if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
      if (backInst.instanceColor) backInst.instanceColor.needsUpdate = true;
      if (headrestInst.instanceColor) headrestInst.instanceColor.needsUpdate = true;
    }

    // Immediate initial camera position based on starting mode
    const focusZ = studio.firstRowDistM + (studio.rows * studio.rowPitchM) * 0.45;
    if (viewModeRef.current === "intro") {
      camera.position.set(-7.5, 9.5, roomDepth * 0.78);
      camera.lookAt(0, screenMidY * 0.72, 2.2);
    } else if (viewModeRef.current === "topdown") {
      camera.position.set(5.4, 15.8, roomDepth * 0.96);
      camera.lookAt(0, 2.1, focusZ * 0.76);
    } else if (viewModeRef.current === "pov") {
      const initSeat =
        seats.find((s) => s.id === selectedIdRef.current) ?? seats[Math.floor(seats.length / 2)];
      if (initSeat) {
        camera.position.set(initSeat.x, initSeat.eyeY, initSeat.z);
        camera.lookAt(0, screenMidY, 0);
      }
    } else {
      camera.position.set(6, 9.2, 19.5);
      camera.lookAt(0, 3.2, 4.5);
    }

    // Raycasting & pointer controls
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

      const hitIdx = getHoveredInstance(e.clientX, e.clientY);
      const seat = hitIdx !== null ? seatsRef.current[hitIdx] ?? null : null;
      hoveredIdRef.current = seat?.id ?? null;
      setHoveredSeat(seat);
      renderer.domElement.style.cursor = seat && !occupiedRef.current.has(seat.id) ? "pointer" : "grab";
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      const wasClick = dragging && movedPx < 6;
      dragging = false;
      if (!wasClick) return;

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

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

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
          filmTitleRef.current
        );
        screenTex.needsUpdate = true;
      }

      // Dynamic cinema lighting + cutaway ceiling logic
      const mode = viewModeRef.current;
      const isElevatedView = mode === "topdown" || mode === "intro";
      ceilingGroup.visible = !isElevatedView;
      beamMesh.visible = !isElevatedView && !houseLightsRef.current;

      const lightsTarget = houseLightsRef.current ? 52 : isElevatedView ? 18 : 2;
      const ambTarget = houseLightsRef.current ? 0.98 : isElevatedView ? 0.68 : 0.34;
      const topFillTarget = isElevatedView ? 1.05 : houseLightsRef.current ? 0.4 : 0.08;

      houseLightLeft.intensity += (lightsTarget - houseLightLeft.intensity) * 0.1;
      houseLightRight.intensity += (lightsTarget - houseLightRight.intensity) * 0.1;
      ambientLight.intensity += (ambTarget - ambientLight.intensity) * 0.1;
      topCutawayLight.intensity += (topFillTarget - topCutawayLight.intensity) * 0.1;
      screenBounceLight.intensity = houseLightsRef.current
        ? 9
        : 18 + Math.sin(tSec * 1.9) * 2.1;

      updateSeatColors();

      const activeSeat =
        seatsRef.current.find((s) => s.id === selectedIdRef.current) ??
        seatsRef.current[Math.floor(seatsRef.current.length / 2)];

      if (mode === "intro") {
        // Dramatic slow architectural sweep showcasing the whole XXI auditorium during loading
        const sweepAngle = -0.35 + Math.sin(tSec * 0.7) * 0.35;
        const radius = Math.max(16.5, roomDepth * 0.92);
        camTargetLook.current.set(0, screenMidY * 0.58, focusZ * 0.65);
        camTargetPos.current.set(
          Math.sin(sweepAngle) * radius * 0.62,
          12.4 + Math.sin(tSec * 0.9) * 0.6,
          focusZ * 0.6 + Math.cos(sweepAngle) * radius * 0.78
        );
      } else if (mode === "topdown") {
        // Architectural elevated top-down cutaway view looking down onto the seats and screen
        const tdDist = Math.max(17.5, roomDepth * 1.05);
        const yaw = topdownOffset.current.yaw;
        const elevation = 15.8 + topdownOffset.current.pitch * 8;
        camTargetLook.current.set(0, 1.6, focusZ * 0.72);
        camTargetPos.current.set(
          Math.sin(yaw) * tdDist * 0.68,
          Math.max(10.5, elevation),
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
        camTargetLook.current.set(0, studio.screenBottomY + 1.9, focusZ * 0.62);
        camTargetPos.current.set(
          camTargetLook.current.x + radius * Math.sin(phi) * Math.sin(theta),
          Math.max(1.5, camTargetLook.current.y + radius * Math.cos(phi)),
          camTargetLook.current.z + radius * Math.sin(phi) * Math.cos(theta)
        );
      }

      camera.position.lerp(camTargetPos.current, 0.11);
      const currentLook = new THREE.Vector3(0, 0, -1)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      currentLook.lerp(camTargetLook.current, 0.14);
      camera.lookAt(currentLook);

      renderer.render(scene, camera);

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
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [studio, seats]);

  const handleResetLook = () => {
    povAngles.current = { yaw: 0, pitch: 0 };
    setLookOffset({ yaw: 0, pitch: 0 });
  };

  const povMoved = Math.abs(lookOffset.yaw) > 0.02 || Math.abs(lookOffset.pitch) > 0.02;

  const modeLabel =
    viewMode === "pov"
      ? `POV KURSI ${selectedSeat?.id ?? "-"}`
      : viewMode === "topdown"
        ? "SUDUT ATAS STUDIO"
        : viewMode === "intro"
          ? "MEMUAT STUDIO"
          : "ORBIT 3D";

  const modeHint =
    viewMode === "pov"
      ? "Seret layar untuk menoleh kanan atau kiri"
      : viewMode === "topdown"
        ? "Klik kursi mana saja untuk langsung duduk di POV 3D"
        : "Seret untuk putar, scroll untuk zoom, klik kursi untuk duduk";

  return (
    <div className="viewport-frame" aria-label="Viewport 3D Studio Bioskop">
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {!sceneReady && !webglError && (
        <div className="viewport-state-overlay" role="status">
          <p className="viewport-state-title">Menyiapkan auditorium 3D...</p>
          <p className="viewport-state-sub">
            Merakit layar {studio.screenWidthM.toFixed(1)}m dan {seats.length} kursi {studio.studioName}.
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
            </div>
          </div>

          {hoveredSeat && (
            <div className="viewport-hover-tip">
              <strong>Kursi {hoveredSeat.id}</strong>
              {" · "}
              {hoveredSeat.distanceM} m
              {" · "}
              {occupiedIds.has(hoveredSeat.id) ? "Terisi" : zoneLabelId(hoveredSeat.zone)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
