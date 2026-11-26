export type StudioId = "xxi-deluxe" | "xxi-imax" | "cgv-starium" | "cinepolis-macro";

export interface CinemaStudioSpec {
  id: StudioId;
  brand: string;
  studioName: string;
  shortName: string;
  sampleLocations: string;
  tagline: string;
  screenWidthM: number;
  screenHeightM: number;
  screenBottomY: number;
  screenCurveRadiusM: number; // 0 = flat screen
  rows: number;
  cols: number;
  aisleAfterCols: number[];
  firstRowDistM: number;
  rowPitchM: number;
  rowRiseM: number;
  seatPitchM: number;
  vipLastRows: number;
  ticketPriceIdr: number;
  vipPriceIdr: number;
  referenceNote: string;
  seatUpholsteryHex: string;
  curtainHex: string;
  wallAccentHex: string;
}

export interface ScreeningFilm {
  id: string;
  title: string;
  genre: string;
  durationMin: number;
  rating: string;
  formatNote: string;
}

export const SAMPLE_FILMS: ScreeningFilm[] = [
  {
    id: "sora-senja",
    title: "LANGIT DI ATAS JAKARTA",
    genre: "Drama / Sci-Fi",
    durationMin: 132,
    rating: "R13+",
    formatNote: "Simulasi 2D Scope 2.39:1",
  },
  {
    id: "merapi-zero",
    title: "GARIS MERAPI",
    genre: "Aksi / Thriller",
    durationMin: 144,
    rating: "D17+",
    formatNote: "Simulasi IMAX 1.90:1",
  },
  {
    id: "kereta-malam",
    title: "KERETA MALAM BANDUNG",
    genre: "Misteri",
    durationMin: 118,
    rating: "R13+",
    formatNote: "Simulasi Dolby Atmos",
  },
];

export const SHOWTIMES = ["14:15", "17:00", "19:30", "21:45"] as const;

export type SeatComfortZone =
  | "sweet-spot"
  | "front-steep"
  | "side-angle"
  | "back-relaxed"
  | "balanced";

export interface ComputedSeat {
  id: string;
  rowLabel: string;
  rowIndex: number;
  colNumber: number; // 1-based physical seat number
  x: number;
  y: number; // floor height at this row
  z: number; // distance from screen plane (screen at z = 0)
  eyeY: number;
  distanceM: number;
  neckTiltDeg: number; // positive = looking up
  horizontalAngleDeg: number; // off-axis angle from screen center
  screenFovDeg: number; // horizontal angular width of screen from this seat
  comfortScore: number; // 0..100 mathematical score
  zone: SeatComfortZone;
  isVip: boolean;
  defaultOccupied: boolean;
}

export const CINEMA_STUDIOS: CinemaStudioSpec[] = [
  {
    id: "xxi-deluxe",
    brand: "XXI",
    studioName: "XXI Deluxe (Reguler)",
    shortName: "XXI DELUXE",
    sampleLocations: "Ref: Tunjungan Plaza / Grand Indonesia XXI",
    tagline: "Studio reguler klasik dengan layar datar 12.6m, lorong tengah tunggal, dan dinding akustik hangat.",
    screenWidthM: 12.6,
    screenHeightM: 5.3,
    screenBottomY: 1.5,
    screenCurveRadiusM: 0,
    rows: 10,
    cols: 16,
    aisleAfterCols: [8],
    firstRowDistM: 4.4,
    rowPitchM: 1.08,
    rowRiseM: 0.25,
    seatPitchM: 0.58,
    vipLastRows: 0,
    ticketPriceIdr: 50000,
    vipPriceIdr: 50000,
    referenceNote: "Dimensi preset referensi studio reguler 160 kursi.",
    seatUpholsteryHex: "#6f1d28",
    curtainHex: "#4b1018",
    wallAccentHex: "#d99b38",
  },
  {
    id: "xxi-imax",
    brand: "XXI",
    studioName: "XXI IMAX",
    shortName: "XXI IMAX",
    sampleLocations: "Ref: Gandaria City / Pakuwon / Kelapa Gading IMAX",
    tagline: "Layar melengkung raksasa 20.4m dengan tribun curam 0.41m per baris agar pandangan tetap bebas.",
    screenWidthM: 20.4,
    screenHeightM: 11.0,
    screenBottomY: 1.1,
    screenCurveRadiusM: 28,
    rows: 11,
    cols: 20,
    aisleAfterCols: [4, 16],
    firstRowDistM: 5.8,
    rowPitchM: 1.18,
    rowRiseM: 0.41,
    seatPitchM: 0.6,
    vipLastRows: 0,
    ticketPriceIdr: 75000,
    vipPriceIdr: 75000,
    referenceNote: "Dimensi preset referensi auditorium IMAX lengkung 220 kursi.",
    seatUpholsteryHex: "#1f3454",
    curtainHex: "#131926",
    wallAccentHex: "#4f8ef7",
  },
  {
    id: "cgv-starium",
    brand: "CGV",
    studioName: "CGV Starium",
    shortName: "CGV STARIUM",
    sampleLocations: "Ref: CGV Grand Indonesia / Paris Van Java",
    tagline: "Layar ultra-lebar 19.2m dengan dua lorong akses dan deretan Sweetbox di baris paling belakang.",
    screenWidthM: 19.2,
    screenHeightM: 8.1,
    screenBottomY: 1.35,
    screenCurveRadiusM: 36,
    rows: 11,
    cols: 18,
    aisleAfterCols: [4, 14],
    firstRowDistM: 5.4,
    rowPitchM: 1.18,
    rowRiseM: 0.32,
    seatPitchM: 0.59,
    vipLastRows: 1,
    ticketPriceIdr: 60000,
    vipPriceIdr: 85000,
    referenceNote: "Dimensi preset referensi auditorium layar lebar CGV 198 kursi.",
    seatUpholsteryHex: "#7b2024",
    curtainHex: "#3a1316",
    wallAccentHex: "#e5583c",
  },
  {
    id: "cinepolis-macro",
    brand: "Cinepolis",
    studioName: "Cinepolis Macro XE",
    shortName: "MACRO XE",
    sampleLocations: "Ref: Cinepolis Pejaten / Mangga Dua Square",
    tagline: "Studio format besar 16.8m dengan dua baris belakang kelas VIP Recliner yang lebih lega.",
    screenWidthM: 16.8,
    screenHeightM: 7.1,
    screenBottomY: 1.4,
    screenCurveRadiusM: 42,
    rows: 10,
    cols: 16,
    aisleAfterCols: [8],
    firstRowDistM: 5.2,
    rowPitchM: 1.18,
    rowRiseM: 0.3,
    seatPitchM: 0.6,
    vipLastRows: 2,
    ticketPriceIdr: 55000,
    vipPriceIdr: 95000,
    referenceNote: "Dimensi preset referensi Macro XE 160 kursi dengan 2 baris VIP.",
    seatUpholsteryHex: "#23384d",
    curtainHex: "#141d29",
    wallAccentHex: "#e5a93c",
  },
];

function deterministicOccupied(
  studioIndex: number,
  r: number,
  c: number,
  rows: number,
  cols: number
): boolean {
  const rowCenter = rows * 0.56;
  const colCenter = (cols + 1) / 2;
  const distNorm = Math.hypot((r - rowCenter) / 3.2, (c - colCenter) / 4.2);
  const hash = Math.abs(Math.sin((studioIndex + 1) * 37.3 + r * 19.7 + c * 43.1));
  if (distNorm < 0.85) return hash > 0.62;
  if (distNorm < 1.45) return hash > 0.78;
  return hash > 0.91;
}

export function generateStudioSeats(studio: CinemaStudioSpec): {
  seats: ComputedSeat[];
  sweetSpotIds: Set<string>;
  bestSeatId: string;
} {
  const studioIndex = CINEMA_STUDIOS.findIndex((s) => s.id === studio.id);
  const seats: ComputedSeat[] = [];
  const screenCenterY = studio.screenBottomY + studio.screenHeightM / 2;
  const aisleGapM = 0.95;

  const rawX: number[] = [];
  let cursor = 0;
  for (let col = 1; col <= studio.cols; col++) {
    rawX.push(cursor);
    cursor += studio.seatPitchM;
    if (studio.aisleAfterCols.includes(col)) {
      cursor += aisleGapM;
    }
  }
  const totalWidth = rawX[rawX.length - 1];
  const xOffset = totalWidth / 2;

  for (let r = 0; r < studio.rows; r++) {
    const rowLabel = String.fromCharCode(65 + r);
    const z = studio.firstRowDistM + r * studio.rowPitchM;
    const y = r * studio.rowRiseM;
    const eyeY = y + 1.12;
    const isVip = studio.vipLastRows > 0 && r >= studio.rows - studio.vipLastRows;

    for (let c = 1; c <= studio.cols; c++) {
      const x = rawX[c - 1] - xOffset;
      const dy = screenCenterY - eyeY;
      const distanceM = Math.hypot(x, dy, z);
      const neckTiltDeg = (Math.atan2(dy, Math.hypot(x, z)) * 180) / Math.PI;
      const horizontalAngleDeg = (Math.atan2(Math.abs(x), z) * 180) / Math.PI;

      const leftEdge = -studio.screenWidthM / 2;
      const rightEdge = studio.screenWidthM / 2;
      const angleLeft = Math.atan2(leftEdge - x, z);
      const angleRight = Math.atan2(rightEdge - x, z);
      const screenFovDeg = (Math.abs(angleRight - angleLeft) * 180) / Math.PI;

      const idealFov = studio.screenCurveRadiusM > 0 ? 54 : 40;
      const steepFovCutoff = studio.screenCurveRadiusM > 0 ? 78 : 62;
      const fovPenalty = Math.abs(screenFovDeg - idealFov) * 1.2;
      const neckPenalty =
        neckTiltDeg > 15 ? (neckTiltDeg - 15) * 2.4 : Math.max(0, -neckTiltDeg - 4) * 1.2;
      const sidePenalty = horizontalAngleDeg * 1.25;
      const comfortScore = Math.max(
        18,
        Math.min(99, Math.round(100 - fovPenalty - neckPenalty - sidePenalty))
      );

      let zone: SeatComfortZone = "balanced";
      if (neckTiltDeg >= 19 || screenFovDeg >= steepFovCutoff) {
        zone = "front-steep";
      } else if (horizontalAngleDeg >= 20) {
        zone = "side-angle";
      } else if (comfortScore >= 82) {
        zone = "sweet-spot";
      } else if (r >= studio.rows - 2) {
        zone = "back-relaxed";
      }

      seats.push({
        id: `${rowLabel}${c}`,
        rowLabel,
        rowIndex: r,
        colNumber: c,
        x,
        y,
        z,
        eyeY,
        distanceM: Number(distanceM.toFixed(1)),
        neckTiltDeg: Number(neckTiltDeg.toFixed(1)),
        horizontalAngleDeg: Number(horizontalAngleDeg.toFixed(1)),
        screenFovDeg: Number(screenFovDeg.toFixed(1)),
        comfortScore,
        zone,
        isVip,
        defaultOccupied: deterministicOccupied(studioIndex, r, c, studio.rows, studio.cols),
      });
    }
  }

  const sortedByScore = [...seats].sort((a, b) => b.comfortScore - a.comfortScore);
  const bestSeatId = sortedByScore[0]?.id ?? "F8";
  const sweetSpotIds = new Set(seats.filter((s) => s.zone === "sweet-spot").map((s) => s.id));

  return { seats, sweetSpotIds, bestSeatId };
}

export function getCenterSeatForRow(seats: ComputedSeat[], rowIndex: number): ComputedSeat {
  const rowSeats = seats.filter((s) => s.rowIndex === rowIndex);
  if (rowSeats.length === 0) return seats[0];
  return rowSeats.reduce((best, cur) => (Math.abs(cur.x) < Math.abs(best.x) ? cur : best), rowSeats[0]);
}

export function formatIdr(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export function zoneLabelId(zone: SeatComfortZone): string {
  switch (zone) {
    case "sweet-spot":
      return "Sweet Spot";
    case "front-steep":
      return "Dongak / Terlalu Dekat";
    case "side-angle":
      return "Sudut Samping";
    case "back-relaxed":
      return "Baris Belakang Santai";
    default:
      return "Seimbang";
  }
}
