export type StudioId =
  | "xxi-deluxe"
  | "xxi-imax"
  | "xxi-premiere"
  | "cgv-starium"
  | "cgv-velvet"
  | "cinepolis-macro";

export type CityFilter = "Semua" | "Jakarta" | "Bandung" | "Surabaya" | "Lainnya";
export type ScreenAspectMode = "scope" | "imax" | "flat";
export type ProjectionSceneMode = "cinematic" | "countdown" | "subtitles" | "contrast" | "imax-grid";

export interface MallBranch {
  id: string;
  mallName: string;
  city: Exclude<CityFilter, "Semua">;
  recommendedRows: string;
  communityTip: string;
}

export interface CinemaStudioSpec {
  id: StudioId;
  brand: string;
  studioName: string;
  shortName: string;
  cities: Exclude<CityFilter, "Semua">[];
  sampleLocations: string;
  branches: MallBranch[];
  tagline: string;
  seatStyle: "standard" | "recliner" | "bed";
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
  defaultAspect: ScreenAspectMode;
}

export const SAMPLE_FILMS: ScreeningFilm[] = [
  {
    id: "sora-senja",
    title: "LANGIT DI ATAS JAKARTA",
    genre: "Drama / Sci-Fi",
    durationMin: 132,
    rating: "R13+",
    formatNote: "Simulasi 2D Scope 2.39:1",
    defaultAspect: "scope",
  },
  {
    id: "merapi-zero",
    title: "GARIS MERAPI",
    genre: "Aksi / Thriller",
    durationMin: 144,
    rating: "D17+",
    formatNote: "Simulasi IMAX 1.90:1",
    defaultAspect: "imax",
  },
  {
    id: "kereta-malam",
    title: "KERETA MALAM BANDUNG",
    genre: "Misteri",
    durationMin: 118,
    rating: "R13+",
    formatNote: "Simulasi Flat 1.85:1 Atmos",
    defaultAspect: "flat",
  },
];

export const SHOWTIMES = ["14:15", "17:00", "19:30", "21:45"] as const;
export const CITY_FILTERS: CityFilter[] = ["Semua", "Jakarta", "Bandung", "Surabaya", "Lainnya"];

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
    cities: ["Jakarta", "Bandung", "Surabaya", "Lainnya"],
    sampleLocations: "Grand Indonesia · Tunjungan Plaza · Ciwalk XXI",
    branches: [
      {
        id: "gi-xxi",
        mallName: "Grand Indonesia XXI (Studio 1)",
        city: "Jakarta",
        recommendedRows: "Baris G - J (Kursi 6-11)",
        communityTip: "Hindari baris A-C karena layar agak tinggi; baris H-J paling seimbang buat baca subtitel.",
      },
      {
        id: "tp3-xxi",
        mallName: "Tunjungan Plaza 3 XXI",
        city: "Surabaya",
        recommendedRows: "Baris G - I (Kursi 7-10)",
        communityTip: "Lorong tengah memberi ruang pandang lega tanpa kepala persis di depan mata.",
      },
      {
        id: "ciwalk-xxi",
        mallName: "Cihampelas Walk XXI",
        city: "Bandung",
        recommendedRows: "Baris F - I (Kursi 6-11)",
        communityTip: "Baris tengah atas punya balance audio surround paling rata di studio reguler.",
      },
    ],
    tagline: "Studio reguler klasik dengan layar datar 12.6m, lorong tengah tunggal, dan dinding akustik hangat.",
    seatStyle: "standard",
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
    cities: ["Jakarta", "Surabaya", "Lainnya"],
    sampleLocations: "Gandaria City · Kelapa Gading · Pakuwon IMAX",
    branches: [
      {
        id: "gancit-imax",
        mallName: "Gandaria City IMAX",
        city: "Jakarta",
        recommendedRows: "Baris H - K (Kursi 8-13)",
        communityTip: "Tribun curam 41cm per baris bikin kepala baris depan nyaris tidak pernah menghalangi layar.",
      },
      {
        id: "mkg-imax",
        mallName: "Kelapa Gading IMAX",
        city: "Jakarta",
        recommendedRows: "Baris I - K (Kursi 8-13)",
        communityTip: "Untuk film rasio 1.90:1 penuh, baris J-K memberi efek menyeluruh tanpa harus menoleh.",
      },
      {
        id: "pakuwon-imax",
        mallName: "Pakuwon Mall IMAX",
        city: "Surabaya",
        recommendedRows: "Baris H - K (Kursi 7-14)",
        communityTip: "Pilih tengah di antara dua lorong samping supaya kelengkungan layar terasa simetris.",
      },
    ],
    tagline: "Layar melengkung raksasa 20.4m dengan tribun curam 0.41m per baris agar pandangan tetap bebas.",
    seatStyle: "standard",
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
    id: "xxi-premiere",
    brand: "XXI",
    studioName: "XXI The Premiere",
    shortName: "THE PREMIERE",
    cities: ["Jakarta", "Bandung", "Surabaya", "Lainnya"],
    sampleLocations: "Plaza Senayan · Tunjungan Plaza 5 · TSM Bandung",
    branches: [
      {
        id: "ps-premiere",
        mallName: "Plaza Senayan The Premiere",
        city: "Jakarta",
        recommendedRows: "Baris C - E (Kursi 3-6)",
        communityTip: "Saat kursi direbahkan penuh, baris D-E menjaga sudut mata sejajar pusat layar.",
      },
      {
        id: "tp5-premiere",
        mallName: "Tunjungan Plaza 5 The Premiere",
        city: "Surabaya",
        recommendedRows: "Baris C - E (Kursi 3-6)",
        communityTip: "Blok tengah 4 kursi berpasangan punya sudut pandang paling lurus dan tenang.",
      },
      {
        id: "tsm-premiere",
        mallName: "Trans Studio Mall Premiere",
        city: "Bandung",
        recommendedRows: "Baris D - E (Kursi 3-6)",
        communityTip: "Jarak antar baris 1.75m memberi akses keluar masuk bebas tanpa mengganggu sebelah.",
      },
    ],
    tagline: "Studio eksklusif 40 kursi recliner kulit lebar berpasangan dengan ruang kaki 1.75m dan jarak pandang tenang.",
    seatStyle: "recliner",
    screenWidthM: 10.8,
    screenHeightM: 4.6,
    screenBottomY: 1.6,
    screenCurveRadiusM: 0,
    rows: 5,
    cols: 8,
    aisleAfterCols: [2, 6],
    firstRowDistM: 5.4,
    rowPitchM: 1.75,
    rowRiseM: 0.34,
    seatPitchM: 0.92,
    vipLastRows: 5,
    ticketPriceIdr: 150000,
    vipPriceIdr: 150000,
    referenceNote: "Dimensi preset referensi studio Premiere 40 recliner.",
    seatUpholsteryHex: "#4e3322",
    curtainHex: "#2d1d15",
    wallAccentHex: "#e5a93c",
  },
  {
    id: "cgv-starium",
    brand: "CGV",
    studioName: "CGV Starium",
    shortName: "CGV STARIUM",
    cities: ["Jakarta", "Bandung"],
    sampleLocations: "CGV Grand Indonesia · CGV Paris Van Java",
    branches: [
      {
        id: "cgv-gi-starium",
        mallName: "CGV Grand Indonesia (Starium)",
        city: "Jakarta",
        recommendedRows: "Baris H - K (Kursi 7-12)",
        communityTip: "Layar 19.2m sangat lebar; pilih baris atas tengah supaya ujung kiri-kanan tidak terpotong mata.",
      },
      {
        id: "cgv-pvj-starium",
        mallName: "CGV Paris Van Java (Starium)",
        city: "Bandung",
        recommendedRows: "Baris H - K (Kursi 7-12)",
        communityTip: "Baris K Sweetbox cocok untuk berdua dengan jarak pandang santai dan privasi tinggi.",
      },
    ],
    tagline: "Layar ultra-lebar 19.2m dengan dua lorong akses dan deretan Sweetbox di baris paling belakang.",
    seatStyle: "standard",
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
    id: "cgv-velvet",
    brand: "CGV",
    studioName: "CGV Velvet Class",
    shortName: "CGV VELVET",
    cities: ["Jakarta", "Bandung", "Surabaya"],
    sampleLocations: "CGV Pacific Place · Central Park · Paskal 23",
    branches: [
      {
        id: "cgv-pp-velvet",
        mallName: "CGV Pacific Place (Velvet)",
        city: "Jakarta",
        recommendedRows: "Baris D - F (Kursi 3-4)",
        communityTip: "Posisi setengah berbaring paling enak di baris E-F agar dagu tidak menekuk ke dada.",
      },
      {
        id: "cgv-cp-velvet",
        mallName: "CGV Central Park (Velvet)",
        city: "Jakarta",
        recommendedRows: "Baris D - F (Kursi 3-4)",
        communityTip: "Sofa pasangan tengah (kolom 3-4) punya sudut audio stereo paling presisi.",
      },
      {
        id: "cgv-paskal-velvet",
        mallName: "CGV 23 Paskal (Velvet)",
        city: "Bandung",
        recommendedRows: "Baris D - F (Kursi 3-4)",
        communityTip: "Kemiringan tribun 36cm menjaga pandangan layar bebas walau sofa depan terisi penuh.",
      },
    ],
    tagline: "Studio sofa-bed santai 36 tempat duduk dengan kemiringan tribun ekstra nyaman dan ruang kaki luas.",
    seatStyle: "bed",
    screenWidthM: 11.4,
    screenHeightM: 4.9,
    screenBottomY: 1.55,
    screenCurveRadiusM: 0,
    rows: 6,
    cols: 6,
    aisleAfterCols: [2, 4],
    firstRowDistM: 5.2,
    rowPitchM: 1.85,
    rowRiseM: 0.36,
    seatPitchM: 1.05,
    vipLastRows: 6,
    ticketPriceIdr: 180000,
    vipPriceIdr: 180000,
    referenceNote: "Dimensi preset referensi Velvet Class 36 kursi sofa.",
    seatUpholsteryHex: "#5d182d",
    curtainHex: "#310d19",
    wallAccentHex: "#e5a93c",
  },
  {
    id: "cinepolis-macro",
    brand: "Cinepolis",
    studioName: "Cinepolis Macro XE",
    shortName: "MACRO XE",
    cities: ["Jakarta", "Lainnya"],
    sampleLocations: "Pejaten Village · Lippo Plaza Jogja · Sidewalk Bali",
    branches: [
      {
        id: "cp-pejaten-macro",
        mallName: "Cinepolis Pejaten Village (Macro XE)",
        city: "Jakarta",
        recommendedRows: "Baris G - J (Kursi 6-11)",
        communityTip: "Dua baris belakang VIP Recliner berada pas di sweet spot sudut pandang layar 16.8m.",
      },
      {
        id: "cp-jogja-macro",
        mallName: "Cinepolis Lippo Plaza Jogja",
        city: "Lainnya",
        recommendedRows: "Baris G - J (Kursi 6-11)",
        communityTip: "Suara Dolby Atmos terasa paling menyelimuti di baris H-I dekat lorong tengah.",
      },
      {
        id: "cp-bali-macro",
        mallName: "Cinepolis Sidewalk Jimbaran Bali",
        city: "Lainnya",
        recommendedRows: "Baris H - J (Kursi 6-11)",
        communityTip: "Layar lengkung halus R42m membuat kursi sisi kolom 5-6 masih nyaman ditonton.",
      },
    ],
    tagline: "Studio format besar 16.8m dengan dua baris belakang kelas VIP Recliner yang lebih lega.",
    seatStyle: "standard",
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
  const distNorm = Math.hypot(
    (r - rowCenter) / Math.max(1.8, rows * 0.3),
    (c - colCenter) / Math.max(2, cols * 0.28)
  );
  const hash = Math.abs(Math.sin((studioIndex + 1) * 37.3 + r * 19.7 + c * 43.1));
  if (distNorm < 0.85) return hash > 0.64;
  if (distNorm < 1.45) return hash > 0.8;
  return hash > 0.92;
}

export function eyeHeightFromStandingCm(standingCm: number): number {
  const clamped = Math.max(150, Math.min(190, standingCm));
  return Number((1.12 + (clamped - 170) * 0.0055).toFixed(3));
}

export function generateStudioSeats(
  studio: CinemaStudioSpec,
  viewerHeightCm = 170
): {
  seats: ComputedSeat[];
  sweetSpotIds: Set<string>;
  bestSeatId: string;
} {
  const studioIndex = CINEMA_STUDIOS.findIndex((s) => s.id === studio.id);
  const seats: ComputedSeat[] = [];
  const screenCenterY = studio.screenBottomY + studio.screenHeightM / 2;
  const aisleGapM = studio.seatStyle === "standard" ? 0.95 : 1.15;
  const seatedEyeOffset = eyeHeightFromStandingCm(viewerHeightCm);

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
    const eyeY = Number((y + seatedEyeOffset).toFixed(2));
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

      const idealFov = studio.screenCurveRadiusM > 0 ? 54 : 42;
      const steepFovCutoff = studio.screenCurveRadiusM > 0 ? 78 : 62;
      const fovPenalty = Math.abs(screenFovDeg - idealFov) * 1.15;
      const neckPenalty =
        neckTiltDeg > 15 ? (neckTiltDeg - 15) * 2.4 : Math.max(0, -neckTiltDeg - 4) * 1.2;
      const sidePenalty = horizontalAngleDeg * 1.2;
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
  const bestSeatId = sortedByScore[0]?.id ?? "C4";
  const sweetSpotIds = new Set(seats.filter((s) => s.zone === "sweet-spot").map((s) => s.id));

  return { seats, sweetSpotIds, bestSeatId };
}

export function hasSingleSeatGap(
  studio: CinemaStudioSpec,
  seats: ComputedSeat[],
  occupiedIds: Set<string>,
  selectedIds: string[]
): string | null {
  if (selectedIds.length === 0) return null;
  const taken = new Set<string>([...occupiedIds, ...selectedIds]);
  const touchedRows = new Set(
    selectedIds
      .map((id) => seats.find((s) => s.id === id)?.rowIndex)
      .filter((v): v is number => v !== undefined)
  );

  for (const r of touchedRows) {
    const rowSeats = seats.filter((s) => s.rowIndex === r).sort((a, b) => a.colNumber - b.colNumber);
    for (let i = 0; i < rowSeats.length; i++) {
      const cur = rowSeats[i];
      if (taken.has(cur.id)) continue;

      const prev = rowSeats[i - 1];
      const next = rowSeats[i + 1];
      const leftBlocked =
        !prev || studio.aisleAfterCols.includes(prev.colNumber) || taken.has(prev.id);
      const rightBlocked =
        !next || studio.aisleAfterCols.includes(cur.colNumber) || taken.has(next.id);

      if (leftBlocked && rightBlocked) {
        return cur.id;
      }
    }
  }
  return null;
}

export function findAdjacentAvailableSeat(
  seats: ComputedSeat[],
  occupiedIds: Set<string>,
  current: ComputedSeat,
  dRow: number,
  dCol: number
): ComputedSeat | null {
  // Walk up to 4 steps in the desired direction to skip occupied seats smoothly
  for (let step = 1; step <= 4; step++) {
    const targetRow = current.rowIndex + dRow * step;
    const targetCol = current.colNumber + dCol * step;
    const candidate = seats.find(
      (s) => s.rowIndex === targetRow && s.colNumber === targetCol && !occupiedIds.has(s.id)
    );
    if (candidate) return candidate;
  }
  return null;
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

export function seatPersonaLabel(seat: ComputedSeat, studio: CinemaStudioSpec): string {
  if (studio.seatStyle === "bed") return "Mode Rebahan Sultan";
  if (studio.seatStyle === "recliner" && seat.comfortScore >= 82) return "Recliner Sultan";
  if (seat.comfortScore >= 88) return "Raja Sweet Spot";
  if (seat.zone === "sweet-spot") return "Zona Emas Subtitel";
  if (seat.zone === "front-steep") return "Pasukan Dongak";
  if (seat.zone === "side-angle") return "Tim Intip Samping";
  if (seat.zone === "back-relaxed") return "Baris Santai Belakang";
  return "Posisi Aman Seimbang";
}
