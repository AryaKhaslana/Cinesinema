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
import { SeatMap2D } from "../components/SeatMap2D";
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
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [exportingStory, setExportingStory] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const capturePovRef = useRef<(() => string | null) | null>(null);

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

  const availableCount = seats.length - occupiedIds.size;
  const savedCountHere = (userBookedByStudio[studio.id] ?? []).length;
  const totalPrice = selectedSeatsList.reduce(
    (sum, s) => sum + (s.isVip ? studio.vipPriceIdr : studio.ticketPriceIdr),
    0
  );

  return (
    <div className="booking-shell">
      <header className="booking-topbar">
        <div className="booking-brand-row">
          <button type="button" className="btn-back-landing" onClick={onNavigateLanding}>
            Kembali ke Pratinjau
          </button>
          <div>
            <h1 className="booking-brand-title">CINESINEMA · PESAN TIKET</h1>
            <p className="booking-brand-sub">
              Pilih sampai {MAX_SEATS} kursi · Gunakan tombol panah keyboard untuk geser POV 3D
            </p>
          </div>
        </div>

        <div className="topbar-right-stack">
          <div className="city-filter-row" role="group" aria-label="Filter Kota Referensi">
            {CITY_FILTERS.map((city) => (
              <button
                key={city}
                type="button"
                className={`city-pill ${cityFilter === city ? "active" : ""}`}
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

          <nav className="studio-tabs" aria-label="Pilih Studio Bioskop">
            {visibleStudios.map((st) => {
              const active = st.id === studio.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  className={`studio-tab ${active ? "active" : ""}`}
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
        </div>
      </header>

      <main className="main-workspace" data-ui>
        <section className="stage-column">
          <div className="stage-header">
            <div className="studio-meta">
              <h2>
                {activeBranch.mallName} · {activeFilm.title}
              </h2>
              <p>
                {studio.studioName} · Rekomendasi: <strong>{activeBranch.recommendedRows}</strong>
              </p>
            </div>

            <div className="stage-actions">
              <button
                type="button"
                className={`btn ${tourActive ? "btn-audio-playing" : ""}`}
                onClick={handleStartTour}
              >
                {tourActive ? "Hentikan Tur" : "Tur Sinematik"}
              </button>

              <button
                type="button"
                className={`btn ${heatmapMode ? "btn-active" : ""}`}
                onClick={() => setHeatmapMode((v) => !v)}
              >
                {heatmapMode ? "Heatmap Aktif" : "Heatmap 3D"}
              </button>

              <button
                type="button"
                className={`btn ${showFrontViewers ? "btn-active" : ""}`}
                onClick={() => setShowFrontViewers((v) => !v)}
              >
                {showFrontViewers ? "Sembunyi Penonton" : "Penonton Depan"}
              </button>

              <button
                type="button"
                className={`btn ${houseLightsOn ? "btn-active" : ""}`}
                onClick={() => setHouseLightsOn((v) => !v)}
              >
                {houseLightsOn ? "Gelapkan Lampu" : "Lampu Studio"}
              </button>

              <button
                type="button"
                className={`btn ${calibrationOpen ? "btn-active" : ""}`}
                onClick={() => setCalibrationOpen((v) => !v)}
              >
                {calibrationOpen ? "Tutup Kalibrasi" : "Atur Adegan & Tinggi"}
              </button>

              <button
                type="button"
                className="btn btn-story-wa"
                disabled={exportingStory}
                onClick={() => void handleExportStoryCard()}
              >
                {exportingStory ? "Membuat Story..." : "Story WA 9:16"}
              </button>

              <button type="button" className="btn btn-primary" onClick={handleJumpBestSeat}>
                Sweet Spot ({firstAvailableSweetSeat.id})
              </button>
            </div>
          </div>

          {/* Indonesian Mall Selector + Community Tip + Audio/Share Controls */}
          <div className="mall-tip-bar">
            <div className="mall-select-wrap">
              <label htmlFor="branch-select">Cabang Mall:</label>
              <select
                id="branch-select"
                className="branch-select"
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
            </div>
            <p className="mall-tip-text">{activeBranch.communityTip}</p>
            <div className="mall-bar-actions">
              <button
                type="button"
                className={`btn ${audioPlaying ? "btn-audio-playing" : ""}`}
                onClick={handleToggleAudioTest}
              >
                {audioPlaying ? "Hentikan Audio" : "Tes Audio 3D"}
              </button>
              <button type="button" className="btn" onClick={() => void handleSharePovLink()}>
                {shareCopied ? "Link Disalin" : `Bagikan POV (${selectedSeat.id})`}
              </button>
            </div>
          </div>

          {/* Collapsible Eye Height, Projection Scene & Aspect Ratio Calibration Bar */}
          {calibrationOpen && (
            <div className="calibration-bar">
              <div className="height-control">
                <label htmlFor="viewer-height-slider">
                  Tinggi: <strong>{viewerHeightCm} cm</strong> (Mata {selectedSeat.eyeY} m)
                </label>
                <input
                  id="viewer-height-slider"
                  type="range"
                  min={150}
                  max={190}
                  step={2}
                  value={viewerHeightCm}
                  onChange={(e) => setViewerHeightCm(Number(e.target.value))}
                  className="height-slider"
                />
              </div>

              <div className="scene-control" role="group" aria-label="Pilih Adegan Proyeksi">
                {SCENE_OPTIONS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className={`aspect-btn ${screenScene === sc.id ? "active" : ""}`}
                    onClick={() => setScreenScene(sc.id)}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              <div className="aspect-control" role="group" aria-label="Pilih Rasio Film">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`aspect-btn ${screenAspect === opt.id ? "active" : ""}`}
                    onClick={() => setScreenAspect(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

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

          <div className="metrics-grid" aria-label="Metrik Ergonomi Kursi Terpilih">
            <div className="metric-box">
              <p className="metric-label">Jarak ke Layar</p>
              <p className="metric-val">{selectedSeat.distanceM} m</p>
              <p className="metric-sub">Titik mata kursi {selectedSeat.id}</p>
            </div>

            <div className="metric-box">
              <p className="metric-label">Dongak Leher</p>
              <p
                className={`metric-val ${
                  selectedSeat.neckTiltDeg >= 19 ? "metric-warn" : "metric-good"
                }`}
              >
                {selectedSeat.neckTiltDeg > 0
                  ? `+${selectedSeat.neckTiltDeg}°`
                  : `${selectedSeat.neckTiltDeg}°`}
              </p>
              <p className="metric-sub">
                {selectedSeat.neckTiltDeg >= 19 ? "Agak mendongak" : "Nyaman untuk leher"}
              </p>
            </div>

            <div className="metric-box">
              <p className="metric-label">Lebar Pandang Layar</p>
              <p className="metric-val">{selectedSeat.screenFovDeg}°</p>
              <p className="metric-sub">Referensi SMPTE 36° sampai 45°</p>
            </div>

            <div className="metric-box">
              <p className="metric-label">Skor &amp; Karakter Kursi</p>
              <p className="metric-val">{selectedSeat.comfortScore}/100</p>
              <p className="metric-sub">{seatPersonaLabel(selectedSeat, studio)}</p>
            </div>
          </div>
        </section>

        <aside className="sidebar-column">
          <section className="panel-card">
            <div className="panel-head">
              <h2 className="panel-title">Film &amp; Jadwal Tayang</h2>
              <span className="tabular-sub">{activeFilm.formatNote}</span>
            </div>

            <div className="film-selector">
              {SAMPLE_FILMS.map((film) => (
                <button
                  key={film.id}
                  type="button"
                  className={`film-btn ${film.id === activeFilm.id ? "active" : ""}`}
                  onClick={() => handleSelectFilm(film.id)}
                >
                  <strong>{film.title}</strong>
                  <span>
                    {film.genre} · {film.rating}
                  </span>
                </button>
              ))}
            </div>

            <div className="showtime-row">
              {SHOWTIMES.map((time) => (
                <button
                  key={time}
                  type="button"
                  className={`studio-tab ${showtime === time ? "active" : ""}`}
                  onClick={() => setShowtime(time)}
                  aria-pressed={showtime === time}
                >
                  {time}
                </button>
              ))}
            </div>
          </section>

          <section className="panel-card">
            <div className="panel-head">
              <h2 className="panel-title">Pilih Kursi (Maks. {MAX_SEATS})</h2>
              <span className="tabular-sub">
                {availableCount}/{seats.length} kosong
              </span>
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

            <div className="panel-actions-row">
              <button
                type="button"
                className={`btn ${compareMode ? "btn-active" : ""}`}
                onClick={() => setCompareMode((v) => !v)}
              >
                {compareMode ? "Klik kursi kedua di peta..." : "Bandingkan 2 POV"}
              </button>

              <button
                type="button"
                className="btn"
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
                <button type="button" className="btn" onClick={handleClearMyBookings}>
                  Reset Tiket Saya ({savedCountHere})
                </button>
              )}
            </div>
          </section>

          {compareSeat && (
            <section className="panel-card" aria-label="Perbandingan Dua Kursi">
              <div className="panel-head">
                <h2 className="panel-title">Banding POV &amp; Delta</h2>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className={`btn ${splitCompareActive ? "btn-active" : ""}`}
                    onClick={() => {
                      setViewMode("pov");
                      setSplitCompareActive((v) => !v);
                    }}
                  >
                    {splitCompareActive ? "Tutup Split" : "Split 2 POV"}
                  </button>
                  <button type="button" className="btn" onClick={handleSwapCompareToActive}>
                    Tukar ({compareSeat.id})
                  </button>
                </div>
              </div>
              <div className="compare-grid">
                <div className="compare-col" style={{ borderLeftColor: "var(--seat-selected)" }}>
                  <strong>POV: {selectedSeat.id}</strong>
                  <p className="compare-line">Jarak: {selectedSeat.distanceM} m</p>
                  <p className="compare-line">Dongak: {selectedSeat.neckTiltDeg}°</p>
                  <p className="compare-line">FOV: {selectedSeat.screenFovDeg}°</p>
                  <p className="compare-line">Skor: {selectedSeat.comfortScore}/100</p>
                </div>
                <div className="compare-col" style={{ borderLeftColor: "var(--seat-compare)" }}>
                  <strong>Banding: {compareSeat.id}</strong>
                  <p className="compare-line">Jarak: {compareSeat.distanceM} m</p>
                  <p className="compare-line">Dongak: {compareSeat.neckTiltDeg}°</p>
                  <p className="compare-line">FOV: {compareSeat.screenFovDeg}°</p>
                  <p className="compare-line">Skor: {compareSeat.comfortScore}/100</p>
                </div>
              </div>
              <p className="compare-delta-note">
                Selisih {selectedSeat.id} vs {compareSeat.id}:{" "}
                <strong>
                  {(selectedSeat.distanceM - compareSeat.distanceM >= 0 ? "+" : "") +
                    (selectedSeat.distanceM - compareSeat.distanceM).toFixed(1)}{" "}
                  m
                </strong>
                , skor{" "}
                <strong>
                  {(selectedSeat.comfortScore - compareSeat.comfortScore >= 0 ? "+" : "") +
                    (selectedSeat.comfortScore - compareSeat.comfortScore)}{" "}
                  poin
                </strong>
                .
              </p>
            </section>
          )}

          <section className="panel-card panel-card-sticky">
            <div className="panel-head">
              <h2 className="panel-title">Keranjang Kursi ({selectedSeatsList.length})</h2>
              <span className="tabular-sub">Terbaik: {bestSeatId}</span>
            </div>

            <div className="cart-chips" aria-label="Daftar Kursi Terpilih">
              {selectedSeatsList.map((s) => {
                const isPov = s.id === selectedSeat.id;
                return (
                  <div key={s.id} className={`cart-chip ${isPov ? "is-pov" : ""}`}>
                    <button
                      type="button"
                      className="cart-chip-focus"
                      onClick={() => {
                        setPovByStudio((prev) => ({ ...prev, [studio.id]: s.id }));
                        setViewMode("pov");
                      }}
                    >
                      {s.id} {isPov ? "(POV)" : ""}
                    </button>
                    {selectedSeatsList.length > 1 && (
                      <button
                        type="button"
                        className="cart-chip-remove"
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

            {orphanSeatId && (
              <p className="warn-gap-msg" role="status">
                Peringatan kursi jomblo: pilihan ini menyisakan 1 kursi kosong terisolasi di{" "}
                <strong>{orphanSeatId}</strong>.
              </p>
            )}

            <div className="checkout-summary">
              <div>
                <div className="checkout-seat-line">
                  {selectedSeatsList.length} Kursi ({selectedSeatsList.map((s) => s.id).join(", ")})
                </div>
                <div className="tabular-sub">
                  {activeFilm.title} · {showtime} WIB
                </div>
              </div>
              <span className="price-big">{formatIdr(totalPrice)}</span>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ justifyContent: "center" }}
              onClick={() => setBookingOpen(true)}
            >
              Terbitkan Tiket Simulasi ({selectedSeatsList.length} Kursi)
            </button>
          </section>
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
