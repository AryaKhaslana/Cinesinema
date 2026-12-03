import { useEffect, useMemo, useRef, useState } from "react";
import {
  CINEMA_STUDIOS,
  CITY_FILTERS,
  SAMPLE_FILMS,
  SHOWTIMES,
  type CinemaStudioSpec,
  type CityFilter,
  type ProjectionSceneMode,
  type ScreenAspectMode,
  type StudioId,
  findAdjacentAvailableSeat,
  formatIdr,
  generateStudioSeats,
  hasSingleSeatGap,
  seatPersonaLabel,
} from "../data/studios";
import { type CameraViewMode, CinemaStage3D } from "../components/CinemaStage3D";
import { MiniSeatMapSvg, SeatMap2D } from "../components/SeatMap2D";
import { BookingModal } from "../components/BookingModal";
import { playSpatialAudioTest, stopSpatialAudioTest } from "../utils/spatialAudio";
import { exportStoryCardPng } from "../utils/storyCard";

interface BookingPageProps {
  initialStudioId: StudioId;
  initialShowtime: string;
  initialSeatId?: string;
  onNavigateLanding: () => void;
}

const MAX_SEATS = 6;
const STORAGE_KEY = "cinesinema_booked_v1";

const ASPECT_OPTIONS: Array<{ id: ScreenAspectMode; label: string }> = [
  { id: "scope", label: "2.39:1" },
  { id: "imax", label: "1.90:1" },
  { id: "flat", label: "1.85:1" },
];

const SCENE_OPTIONS: Array<{ id: ProjectionSceneMode; label: string }> = [
  { id: "cinematic", label: "Sinematik" },
  { id: "countdown", label: "Countdown 3·2·1" },
  { id: "subtitles", label: "Subtitel 2 Baris" },
  { id: "contrast", label: "Gelap" },
  { id: "imax-grid", label: "Grid Optik" },
];

function loadSavedBookings(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, string[]>;
    }
    return {};
  } catch {
    return {};
  }
}

function showtimeFormatTag(studio: CinemaStudioSpec, time: string): string {
  if (studio.id === "xxi-imax") return "IMAX";
  if (studio.id === "xxi-premiere") return "VIP";
  if (studio.id === "cgv-velvet") return "VELVET";
  return time === "19:30" ? "ATMOS" : "2D";
}

function seatEyebrowLabel(x: number, zone: string): string {
  if (Math.abs(x) < 0.75 && zone === "sweet-spot") return "CENTRE LINE · SWEET SPOT";
  if (Math.abs(x) < 1.1) return "CENTRE LINE";
  if (zone === "sweet-spot") return "SWEET SPOT";
  if (zone === "front-steep") return "FRONT SECTION";
  if (zone === "back-relaxed") return "BACK GALLERY";
  return "SIDE WING";
}

export function BookingPage({
  initialStudioId,
  initialShowtime,
  initialSeatId,
  onNavigateLanding,
}: BookingPageProps) {
  const [cityFilter, setCityFilter] = useState<CityFilter>("Semua");
  const [studioId, setStudioId] = useState<StudioId>(initialStudioId);
  const [branchByStudio, setBranchByStudio] = useState<Record<string, string>>({});
  const [filmId, setFilmId] = useState<string>(SAMPLE_FILMS[0].id);
  const [showtime, setShowtime] = useState<string>(initialShowtime);
  const [viewMode, setViewMode] = useState<CameraViewMode>("pov");
  const [houseLightsOn, setHouseLightsOn] = useState(false);
  const [heatmapMode, setHeatmapMode] = useState(false);
  const [showFrontViewers, setShowFrontViewers] = useState(false);
  const [screenAspect, setScreenAspect] = useState<ScreenAspectMode>("scope");
  const [screenScene, setScreenScene] = useState<ProjectionSceneMode>("cinematic");
  const [viewerHeightCm, setViewerHeightCm] = useState<number>(170);
  const [compareMode, setCompareMode] = useState(false);
  const [splitCompareActive, setSplitCompareActive] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"map" | "pov">("pov");
  const [tourActive, setTourActive] = useState(false);
  const [exportingStory, setExportingStory] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const capturePovRef = useRef<(() => string | null) | null>(null);
  const seatMapPanelRef = useRef<HTMLElement | null>(null);

  const [userBookedByStudio, setUserBookedByStudio] = useState<Record<string, string[]>>(() =>
    loadSavedBookings()
  );
  const [allEmptyByStudio, setAllEmptyByStudio] = useState<Record<string, boolean>>({});

  // Persist user-booked seats into localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userBookedByStudio));
    } catch {
      // Ignore storage quota errors in private mode
    }
  }, [userBookedByStudio]);

  // Stop Web Audio sweep cleanly on unmount
  useEffect(() => () => stopSpatialAudioTest(), []);

  const visibleStudios = useMemo(() => {
    if (cityFilter === "Semua") return CINEMA_STUDIOS;
    return CINEMA_STUDIOS.filter((s) => s.cities.includes(cityFilter));
  }, [cityFilter]);

  const studio: CinemaStudioSpec = useMemo(
    () => CINEMA_STUDIOS.find((s) => s.id === studioId) ?? CINEMA_STUDIOS[0],
    [studioId]
  );

  const activeBranch = useMemo(() => {
    const savedBranchId = branchByStudio[studio.id];
    const cityMatches =
      cityFilter === "Semua"
        ? studio.branches
        : studio.branches.filter((b) => b.city === cityFilter);
    const pool = cityMatches.length > 0 ? cityMatches : studio.branches;
    return pool.find((b) => b.id === savedBranchId) ?? pool[0];
  }, [branchByStudio, cityFilter, studio.branches, studio.id]);

  const activeFilm = useMemo(
    () => SAMPLE_FILMS.find((f) => f.id === filmId) ?? SAMPLE_FILMS[0],
    [filmId]
  );

  const { seats, bestSeatId } = useMemo(
    () => generateStudioSeats(studio, viewerHeightCm),
    [studio, viewerHeightCm]
  );

  const occupiedIds = useMemo(() => {
    const set = new Set<string>();
    const clearDefaults = Boolean(allEmptyByStudio[studio.id]);
    if (!clearDefaults) {
      for (const s of seats) {
        if (s.defaultOccupied) set.add(s.id);
      }
    }
    const userBooked = userBookedByStudio[studio.id];
    if (userBooked) {
      for (const id of userBooked) set.add(id);
    }
    return set;
  }, [allEmptyByStudio, seats, studio.id, userBookedByStudio]);

  const firstAvailableSweetSeat = useMemo(() => {
    return (
      seats
        .filter((s) => !occupiedIds.has(s.id))
        .sort((a, b) => b.comfortScore - a.comfortScore)[0] ?? seats[0]
    );
  }, [occupiedIds, seats]);

  const [cartByStudio, setCartByStudio] = useState<Record<string, string[]>>(() =>
    initialSeatId ? { [initialStudioId]: [initialSeatId] } : {}
  );
  const [povByStudio, setPovByStudio] = useState<Record<string, string>>(() =>
    initialSeatId ? { [initialStudioId]: initialSeatId } : {}
  );
  const [compareByStudio, setCompareByStudio] = useState<Record<string, string | null>>({});

  const selectedSeatIds = useMemo(() => {
    const raw = cartByStudio[studio.id];
    const clean = (raw ?? []).filter((id) => !occupiedIds.has(id) && seats.some((s) => s.id === id));
    return clean.length > 0 ? clean : [firstAvailableSweetSeat.id];
  }, [cartByStudio, firstAvailableSweetSeat.id, occupiedIds, seats, studio.id]);

  const activeSeatId = useMemo(() => {
    const req = povByStudio[studio.id];
    if (req && selectedSeatIds.includes(req)) return req;
    return selectedSeatIds[selectedSeatIds.length - 1] ?? firstAvailableSweetSeat.id;
  }, [firstAvailableSweetSeat.id, povByStudio, selectedSeatIds, studio.id]);

  const selectedSeat = useMemo(
    () => seats.find((s) => s.id === activeSeatId) ?? firstAvailableSweetSeat,
    [activeSeatId, firstAvailableSweetSeat, seats]
  );

  const selectedSeatsList = useMemo(
    () =>
      selectedSeatIds
        .map((id) => seats.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => s !== undefined),
    [seats, selectedSeatIds]
  );

  const compareSeatId = compareByStudio[studio.id] ?? null;
  const compareSeat = useMemo(
    () => (compareSeatId ? seats.find((s) => s.id === compareSeatId) ?? null : null),
    [compareSeatId, seats]
  );

  const orphanSeatId = useMemo(
    () => hasSingleSeatGap(studio, seats, occupiedIds, selectedSeatIds),
    [occupiedIds, seats, selectedSeatIds, studio]
  );

  // Keyboard arrow seat navigation (ArrowUp/Down/Left/Right) while exploring POV
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (bookingOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      let dRow = 0;
      let dCol = 0;
      if (e.key === "ArrowUp") dRow = -1;
      else if (e.key === "ArrowDown") dRow = 1;
      else if (e.key === "ArrowLeft") dCol = -1;
      else if (e.key === "ArrowRight") dCol = 1;
      else return;

      e.preventDefault();
      const nextSeat = findAdjacentAvailableSeat(seats, occupiedIds, selectedSeat, dRow, dCol);
      if (!nextSeat) return;

      setCartByStudio((prev) => {
        const cur = prev[studio.id] ?? [selectedSeat.id];
        const updated =
          cur.length <= 1
            ? [nextSeat.id]
            : cur.includes(nextSeat.id)
              ? cur
              : [...cur.slice(0, -1), nextSeat.id];
        return { ...prev, [studio.id]: updated };
      });
      setPovByStudio((prev) => ({ ...prev, [studio.id]: nextSeat.id }));
      setViewMode("pov");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bookingOpen, occupiedIds, seats, selectedSeat, studio.id]);

  const handleSeatClick = (seatId: string) => {
    if (occupiedIds.has(seatId)) return;

    if (compareMode) {
      setCompareByStudio((prev) => ({ ...prev, [studio.id]: seatId }));
      setCompareMode(false);
      setSplitCompareActive(true);
      setViewMode("pov");
      setMobilePane("pov");
      return;
    }

    const alreadyInCart = selectedSeatIds.includes(seatId);
    if (alreadyInCart) {
      setPovByStudio((prev) => ({ ...prev, [studio.id]: seatId }));
      setViewMode("pov");
      return;
    }

    const nextCart =
      selectedSeatIds.length >= MAX_SEATS
        ? [...selectedSeatIds.slice(1), seatId]
        : [...selectedSeatIds, seatId];

    setCartByStudio((prev) => ({ ...prev, [studio.id]: nextCart }));
    setPovByStudio((prev) => ({ ...prev, [studio.id]: seatId }));
    setViewMode("pov");
  };

  const handleRemoveCartSeat = (seatId: string) => {
    if (selectedSeatIds.length <= 1) return;
    const next = selectedSeatIds.filter((id) => id !== seatId);
    setCartByStudio((prev) => ({ ...prev, [studio.id]: next }));
    if (activeSeatId === seatId && next.length > 0) {
      setPovByStudio((prev) => ({ ...prev, [studio.id]: next[next.length - 1] }));
    }
  };

  const handleJumpBestSeat = () => {
    const target = firstAvailableSweetSeat;
    setCartByStudio((prev) => ({ ...prev, [studio.id]: [target.id] }));
    setPovByStudio((prev) => ({ ...prev, [studio.id]: target.id }));
    setViewMode("pov");
  };

  const handleSwapCompareToActive = () => {
    if (!compareSeat) return;
    const prevActive = selectedSeat.id;
    const nextCart = selectedSeatIds.includes(compareSeat.id)
      ? selectedSeatIds
      : [...selectedSeatIds.slice(0, MAX_SEATS - 1), compareSeat.id];
    setCartByStudio((prev) => ({ ...prev, [studio.id]: nextCart }));
    setPovByStudio((prev) => ({ ...prev, [studio.id]: compareSeat.id }));
    setCompareByStudio((prev) => ({ ...prev, [studio.id]: prevActive }));
    setViewMode("pov");
  };

  const handleConfirmBooked = (bookedIds: string[]) => {
    setUserBookedByStudio((prev) => {
      const existing = prev[studio.id] ?? [];
      const merged = Array.from(new Set([...existing, ...bookedIds]));
      return { ...prev, [studio.id]: merged };
    });
    setCartByStudio((prev) => ({ ...prev, [studio.id]: [] }));
  };

  const handleClearMyBookings = () => {
    setUserBookedByStudio((prev) => {
      const next = { ...prev };
      delete next[studio.id];
      return next;
    });
  };

  const handleSharePovLink = async () => {
    const url = `${window.location.origin}/pesan?studio=${studio.id}&time=${encodeURIComponent(
      showtime
    )}&seat=${selectedSeat.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2200);
    } catch {
      window.history.replaceState(
        {},
        "",
        `/pesan?studio=${studio.id}&time=${showtime}&seat=${selectedSeat.id}`
      );
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2200);
    }
  };

  const handleToggleAudioTest = () => {
    if (audioPlaying) {
      stopSpatialAudioTest();
      setAudioPlaying(false);
      return;
    }
    const ok = playSpatialAudioTest(studio, selectedSeat, () => setAudioPlaying(false));
    if (ok) setAudioPlaying(true);
  };

  const handleStartTour = () => {
    if (tourActive) {
      setTourActive(false);
      setViewMode("pov");
      return;
    }
    setSplitCompareActive(false);
    setViewMode("pov");
    setMobilePane("pov");
    setTourActive(true);
  };

  const handleExportStoryCard = async () => {
    const snap = capturePovRef.current?.();
    if (!snap) return;
    setExportingStory(true);
    try {
      await exportStoryCardPng({
        povSnapshotDataUrl: snap,
        studio,
        branchName: activeBranch.mallName,
        seat: selectedSeat,
        filmTitle: activeFilm.title,
      });
    } finally {
      setExportingStory(false);
    }
  };

  const handleSelectFilm = (id: string) => {
    setFilmId(id);
    const chosen = SAMPLE_FILMS.find((f) => f.id === id);
    if (chosen) setScreenAspect(chosen.defaultAspect);
  };

  const handlePickAnother = () => {
    setMobilePane("map");
    seatMapPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const availableCount = seats.length - occupiedIds.size;
  const savedCountHere = (userBookedByStudio[studio.id] ?? []).length;
  const totalPrice = selectedSeatsList.reduce(
    (sum, s) => sum + (s.isVip ? studio.vipPriceIdr : studio.ticketPriceIdr),
    0
  );

  const absOffsetM = Math.abs(selectedSeat.x);
  const offsetValueLabel = absOffsetM < 0.35 ? "0.0 m" : `${absOffsetM.toFixed(1)} m`;
  const offsetDirectionLabel =
    absOffsetM < 0.35
      ? "tepat di tengah"
      : selectedSeat.x < 0
        ? "kiri dari tengah"
        : "kanan dari tengah";
  const seatTierLabel = selectedSeat.isVip ? "Premium" : "Standard";

  return (
    <div className="booking-shell apple-booking-shell">
      {/* Apple-style Minimal Centered Topbar */}
      <header className="apple-topbar">
        <button
          type="button"
          className="apple-circle-btn"
          onClick={onNavigateLanding}
          aria-label="Kembali ke halaman utama"
          title="Kembali ke Pratinjau"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <div className="apple-topbar-center">
          <h1 className="apple-topbar-title">{activeFilm.title}</h1>
          <p className="apple-topbar-sub">
            {activeBranch.mallName} · {studio.studioName}
          </p>
        </div>

        <button
          type="button"
          className={`apple-circle-btn ${toolsOpen ? "is-active" : ""}`}
          onClick={() => setToolsOpen((v) => !v)}
          aria-expanded={toolsOpen}
          aria-label="Buka pengaturan studio dan alat 3D"
          title="Studio, Film & Kalibrasi 3D"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
        </button>
      </header>

      {/* Segmented Showtime + Studio Strip */}
      <div className="apple-controls-strip">
        <div className="apple-segmented-pill" role="group" aria-label="Pilih Jam Tayang">
          {SHOWTIMES.map((time) => {
            const active = showtime === time;
            return (
              <button
                key={time}
                type="button"
                className={`apple-seg-btn ${active ? "active" : ""}`}
                onClick={() => setShowtime(time)}
                aria-pressed={active}
              >
                <span>{time}</span>
                <small>{showtimeFormatTag(studio, time)}</small>
              </button>
            );
          })}
        </div>

        <nav className="apple-studio-pills" aria-label="Pilih Studio Bioskop">
          {visibleStudios.map((st) => {
            const active = st.id === studio.id;
            return (
              <button
                key={st.id}
                type="button"
                className={`apple-pill-tab ${active ? "active" : ""}`}
                onClick={() => {
                  stopSpatialAudioTest();
                  setAudioPlaying(false);
                  setSplitCompareActive(false);
                  setStudioId(st.id);
                }}
                aria-pressed={active}
              >
                {st.shortName}
              </button>
            );
          })}
        </nav>

        {/* Mobile quick switch between Curved Map & 3D POV */}
        <div className="apple-mobile-switcher" role="tablist" aria-label="Tampilan Pemesanan">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "map"}
            className={`apple-seg-btn ${mobilePane === "map" ? "active" : ""}`}
            onClick={() => setMobilePane("map")}
          >
            Peta Kursi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "pov"}
            className={`apple-seg-btn ${mobilePane === "pov" ? "active" : ""}`}
            onClick={() => setMobilePane("pov")}
          >
            POV 3D ({selectedSeat.id})
          </button>
        </div>
      </div>

      {/* Collapsible Studio Details, Film & 3D Calibration Drawer */}
      {toolsOpen && (
        <section className="apple-tools-drawer" aria-label="Pengaturan Studio, Film, dan Alat 3D">
          <div className="apple-tools-grid">
            <div className="apple-tool-group">
              <span className="apple-tool-label">Kota &amp; Cabang Mall</span>
              <div className="apple-chip-row">
                {CITY_FILTERS.map((city) => (
                  <button
                    key={city}
                    type="button"
                    className={`apple-chip-btn ${cityFilter === city ? "active" : ""}`}
                    onClick={() => {
                      setCityFilter(city);
                      if (city !== "Semua" && !studio.cities.includes(city)) {
                        const firstInCity = CINEMA_STUDIOS.find((s) => s.cities.includes(city));
                        if (firstInCity) setStudioId(firstInCity.id);
                      }
                    }}
                  >
                    {city}
                  </button>
                ))}
              </div>
              <select
                id="branch-select"
                className="apple-select"
                value={activeBranch.id}
                onChange={(e) =>
                  setBranchByStudio((prev) => ({ ...prev, [studio.id]: e.target.value }))
                }
              >
                {studio.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.mallName} ({b.city})
                  </option>
                ))}
              </select>
              <p className="apple-tip-note">
                Rekomendasi {activeBranch.recommendedRows}: {activeBranch.communityTip}
              </p>
            </div>

            <div className="apple-tool-group">
              <span className="apple-tool-label">Film &amp; Proyeksi Layar</span>
              <div className="apple-film-list">
                {SAMPLE_FILMS.map((film) => (
                  <button
                    key={film.id}
                    type="button"
                    className={`apple-film-row ${film.id === activeFilm.id ? "active" : ""}`}
                    onClick={() => handleSelectFilm(film.id)}
                  >
                    <strong>{film.title}</strong>
                    <span>{film.genre} · {film.rating}</span>
                  </button>
                ))}
              </div>
              <div className="apple-chip-row">
                {SCENE_OPTIONS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className={`apple-chip-btn ${screenScene === sc.id ? "active" : ""}`}
                    onClick={() => setScreenScene(sc.id)}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
              <div className="apple-chip-row">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`apple-chip-btn ${screenAspect === opt.id ? "active" : ""}`}
                    onClick={() => setScreenAspect(opt.id)}
                  >
                    Rasio {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="apple-tool-group">
              <span className="apple-tool-label">Simulasi 3D &amp; Kalibrasi</span>
              <div className="apple-height-box">
                <label htmlFor="viewer-height-slider">
                  Tinggi Penonton: <strong>{viewerHeightCm} cm</strong> (Mata {selectedSeat.eyeY} m)
                </label>
                <input
                  id="viewer-height-slider"
                  type="range"
                  min={150}
                  max={190}
                  step={2}
                  value={viewerHeightCm}
                  onChange={(e) => setViewerHeightCm(Number(e.target.value))}
                  className="apple-range"
                />
              </div>
              <div className="apple-chip-row">
                <button
                  type="button"
                  className={`apple-chip-btn ${tourActive ? "active" : ""}`}
                  onClick={handleStartTour}
                >
                  {tourActive ? "Hentikan Tur" : "Tur Sinematik"}
                </button>
                <button
                  type="button"
                  className={`apple-chip-btn ${heatmapMode ? "active" : ""}`}
                  onClick={() => setHeatmapMode((v) => !v)}
                >
                  {heatmapMode ? "Heatmap Aktif" : "Heatmap 3D"}
                </button>
                <button
                  type="button"
                  className={`apple-chip-btn ${showFrontViewers ? "active" : ""}`}
                  onClick={() => setShowFrontViewers((v) => !v)}
                >
                  {showFrontViewers ? "Sembunyi Penonton" : "Penonton Depan"}
                </button>
                <button
                  type="button"
                  className={`apple-chip-btn ${houseLightsOn ? "active" : ""}`}
                  onClick={() => setHouseLightsOn((v) => !v)}
                >
                  {houseLightsOn ? "Gelapkan Lampu" : "Lampu Studio"}
                </button>
                <button
                  type="button"
                  className={`apple-chip-btn ${audioPlaying ? "active" : ""}`}
                  onClick={handleToggleAudioTest}
                >
                  {audioPlaying ? "Stop Audio 3D" : "Tes Audio 3D"}
                </button>
                <button
                  type="button"
                  className="apple-chip-btn"
                  disabled={exportingStory}
                  onClick={() => void handleExportStoryCard()}
                >
                  {exportingStory ? "Membuat Story..." : "Story WA 9:16"}
                </button>
                <button
                  type="button"
                  className="apple-chip-btn"
                  onClick={() => void handleSharePovLink()}
                >
                  {shareCopied ? "Link Disalin" : `Bagikan POV (${selectedSeat.id})`}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Split Workspace: Left 3D POV + Frosted Apple Sheet | Right Curved Dot Seat Map */}
      <main className={`apple-booking-grid pane-${mobilePane}`} data-ui>
        {/* LEFT: Full-Bleed 3D Seat POV Stage with Floating Pill + Apple Frosted Bottom Sheet */}
        <section className="apple-pov-column" aria-label="Pratinjau 3D First-Person POV">
          <div className="apple-pov-stage">
            {/* Floating Minimal Top Overlay (Glassmorphism element #1) */}
            <div className="apple-pov-top-overlay">
              <div className="apple-cam-switcher" role="group" aria-label="Mode Kamera 3D">
                <button
                  type="button"
                  className={`apple-cam-btn ${viewMode === "pov" ? "active" : ""}`}
                  onClick={() => {
                    setTourActive(false);
                    setViewMode("pov");
                  }}
                >
                  POV
                </button>
                <button
                  type="button"
                  className={`apple-cam-btn ${viewMode === "topdown" ? "active" : ""}`}
                  onClick={() => {
                    setTourActive(false);
                    setViewMode("topdown");
                  }}
                >
                  Atas
                </button>
                <button
                  type="button"
                  className={`apple-cam-btn ${viewMode === "orbit" ? "active" : ""}`}
                  onClick={() => {
                    setTourActive(false);
                    setViewMode("orbit");
                  }}
                >
                  Orbit
                </button>
              </div>

              <div className="apple-seat-pill">
                <span className="apple-seat-pill-dot" aria-hidden="true" />
                <span>Seat {selectedSeat.id}</span>
              </div>

              <button
                type="button"
                className="apple-cam-action"
                onClick={handleJumpBestSeat}
                title={`Lompat ke kursi paling ideal (${firstAvailableSweetSeat.id})`}
              >
                Sweet Spot {firstAvailableSweetSeat.id}
              </button>
            </div>

            <CinemaStage3D
              studio={studio}
              seats={seats}
              selectedSeat={selectedSeat}
              selectedSeatIds={selectedSeatIds}
              compareSeat={compareSeat}
              splitCompareActive={splitCompareActive}
              occupiedIds={occupiedIds}
              viewMode={viewMode}
              houseLightsOn={houseLightsOn}
              heatmapMode={heatmapMode}
              showFrontViewers={showFrontViewers}
              screenAspect={screenAspect}
              screenScene={screenScene}
              filmTitle={activeFilm.title}
              tourActive={tourActive}
              capturePovRef={capturePovRef}
              minimalHud
              onSelectSeat={(id) => {
                setTourActive(false);
                handleSeatClick(id);
              }}
              onViewModeChange={(mode) => {
                setTourActive(false);
                setViewMode(mode);
              }}
              onToggleSplitCompare={() => setSplitCompareActive((v) => !v)}
              onTourEnd={() => setTourActive(false)}
            />

            {/* Apple Frosted Dark Bottom Sheet (Glassmorphism element #2 — R-10 capped) */}
            <div className="apple-pov-sheet">
              <div className="apple-sheet-handle" aria-hidden="true" />

              <div className="apple-sheet-head">
                <div className="apple-sheet-identity">
                  <span className="apple-sheet-eyebrow">
                    {seatEyebrowLabel(selectedSeat.x, selectedSeat.zone)}
                  </span>
                  <h2 className="apple-sheet-title">
                    Row {selectedSeat.rowLabel}, Seat {selectedSeat.colNumber}
                  </h2>
                  <p className="apple-sheet-sub">
                    {seatTierLabel} · {formatIdr(selectedSeat.isVip ? studio.vipPriceIdr : studio.ticketPriceIdr)}
                    {selectedSeatsList.length > 1
                      ? ` · ${selectedSeatsList.length} kursi dipilih`
                      : ` · Skor ${selectedSeat.comfortScore}/100`}
                  </p>
                </div>

                <MiniSeatMapSvg
                  studio={studio}
                  seats={seats}
                  selectedSeatId={selectedSeat.id}
                  selectedSeatIds={selectedSeatIds}
                  occupiedIds={occupiedIds}
                />
              </div>

              <div className="apple-sheet-metrics" aria-label="Metrik Kursi Terpilih">
                <div className="apple-sheet-metric">
                  <strong>{selectedSeat.distanceM} m</strong>
                  <span>ke layar</span>
                </div>
                <div className="apple-sheet-metric">
                  <strong>{selectedSeat.screenFovDeg}°</strong>
                  <span>sudut layar</span>
                </div>
                <div className="apple-sheet-metric">
                  <strong>{offsetValueLabel}</strong>
                  <span>{offsetDirectionLabel}</span>
                </div>
              </div>

              <p className="apple-sheet-footnote">
                {seatPersonaLabel(selectedSeat, studio)} · Dongak leher{" "}
                {selectedSeat.neckTiltDeg > 0
                  ? `+${selectedSeat.neckTiltDeg}°`
                  : `${selectedSeat.neckTiltDeg}°`}{" "}
                · Seret layar 3D untuk menoleh atau pakai panah keyboard
              </p>

              <div className="apple-sheet-actions">
                <button
                  type="button"
                  className="apple-btn-secondary"
                  onClick={handlePickAnother}
                >
                  Pilih lainnya
                </button>
                <button
                  type="button"
                  className="apple-btn-white"
                  onClick={() => setBookingOpen(true)}
                >
                  Pesan · {formatIdr(totalPrice)}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: Curved Apple Dot Seat Map Card */}
        <aside ref={seatMapPanelRef} className="apple-map-column" aria-label="Peta Kursi Studio">
          <div className="apple-map-card">
            <div className="apple-map-head">
              <div>
                <h2 className="apple-map-title">Pilih Kursi</h2>
                <p className="apple-map-sub">
                  Maks. {MAX_SEATS} kursi · {availableCount}/{seats.length} tersedia · Terbaik {bestSeatId}
                </p>
              </div>
              <button
                type="button"
                className={`apple-chip-btn ${toolsOpen ? "active" : ""}`}
                onClick={() => setToolsOpen((v) => !v)}
              >
                {toolsOpen ? "Tutup Alat" : "Alat 3D"}
              </button>
            </div>

            <SeatMap2D
              studio={studio}
              seats={seats}
              selectedSeatId={selectedSeat.id}
              selectedSeatIds={selectedSeatIds}
              compareSeatId={compareSeat?.id ?? null}
              compareMode={compareMode}
              occupiedIds={occupiedIds}
              onSelectSeat={handleSeatClick}
            />

            {/* Multi-seat Cart Chips */}
            {selectedSeatsList.length > 0 && (
              <div className="apple-cart-chips" aria-label="Kursi Terpilih">
                {selectedSeatsList.map((s) => {
                  const isPov = s.id === selectedSeat.id;
                  return (
                    <div key={s.id} className={`apple-cart-chip ${isPov ? "is-pov" : ""}`}>
                      <button
                        type="button"
                        className="apple-cart-chip-btn"
                        onClick={() => {
                          setPovByStudio((prev) => ({ ...prev, [studio.id]: s.id }));
                          setViewMode("pov");
                          setMobilePane("pov");
                        }}
                      >
                        {s.id} {isPov ? "· POV" : ""}
                      </button>
                      {selectedSeatsList.length > 1 && (
                        <button
                          type="button"
                          className="apple-cart-chip-del"
                          aria-label={`Hapus kursi ${s.id}`}
                          onClick={() => handleRemoveCartSeat(s.id)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {orphanSeatId && (
              <p className="apple-warn-banner" role="status">
                Menyisakan 1 kursi kosong terisolasi di <strong>{orphanSeatId}</strong>.
              </p>
            )}

            <div className="apple-map-utils">
              <button
                type="button"
                className={`apple-chip-btn ${compareMode ? "active" : ""}`}
                onClick={() => setCompareMode((v) => !v)}
              >
                {compareMode ? "Klik kursi kedua..." : "Bandingkan 2 POV"}
              </button>
              <button
                type="button"
                className="apple-chip-btn"
                onClick={() =>
                  setAllEmptyByStudio((prev) => ({
                    ...prev,
                    [studio.id]: !prev[studio.id],
                  }))
                }
              >
                {allEmptyByStudio[studio.id] ? "Simulasi Terisi" : "Kosongkan Semua"}
              </button>
              {savedCountHere > 0 && (
                <button type="button" className="apple-chip-btn" onClick={handleClearMyBookings}>
                  Reset Tiket ({savedCountHere})
                </button>
              )}
            </div>

            {compareSeat && (
              <div className="apple-compare-box" aria-label="Perbandingan Dua Kursi">
                <div className="apple-compare-head">
                  <strong>
                    {selectedSeat.id} vs {compareSeat.id}
                  </strong>
                  <div className="apple-chip-row">
                    <button
                      type="button"
                      className={`apple-chip-btn ${splitCompareActive ? "active" : ""}`}
                      onClick={() => {
                        setViewMode("pov");
                        setMobilePane("pov");
                        setSplitCompareActive((v) => !v);
                      }}
                    >
                      {splitCompareActive ? "Tutup Split" : "Split 2 POV"}
                    </button>
                    <button type="button" className="apple-chip-btn" onClick={handleSwapCompareToActive}>
                      Tukar
                    </button>
                  </div>
                </div>
                <p className="apple-compare-delta">
                  Selisih jarak{" "}
                  <strong>
                    {(selectedSeat.distanceM - compareSeat.distanceM >= 0 ? "+" : "") +
                      (selectedSeat.distanceM - compareSeat.distanceM).toFixed(1)}{" "}
                    m
                  </strong>
                  {" · "}skor{" "}
                  <strong>
                    {(selectedSeat.comfortScore - compareSeat.comfortScore >= 0 ? "+" : "") +
                      (selectedSeat.comfortScore - compareSeat.comfortScore)}{" "}
                    poin
                  </strong>
                </p>
              </div>
            )}

            {/* Apple Bottom Summary Bar matching Reference Screenshot 2 */}
            <div className="apple-map-footer">
              <div className="apple-map-price-col">
                <span className="apple-map-seat-summary">
                  {selectedSeatsList.length === 1
                    ? `Row ${selectedSeat.rowLabel} · Seat ${selectedSeat.colNumber}`
                    : `${selectedSeatsList.length} Kursi · ${selectedSeatsList.map((s) => s.id).join(", ")}`}
                </span>
                <strong className="apple-map-price">{formatIdr(totalPrice)}</strong>
              </div>

              <button
                type="button"
                className="apple-btn-gold"
                onClick={() => {
                  if (window.innerWidth <= 1080) {
                    setMobilePane("pov");
                  } else {
                    setBookingOpen(true);
                  }
                }}
              >
                Lanjut
              </button>
            </div>
          </div>
        </aside>
      </main>

      <BookingModal
        open={bookingOpen}
        studio={studio}
        branchName={activeBranch.mallName}
        seats={selectedSeatsList}
        showtime={showtime}
        filmTitle={activeFilm.title}
        onClose={() => setBookingOpen(false)}
        onConfirmBooked={handleConfirmBooked}
      />
    </div>
  );
}

export default BookingPage;
