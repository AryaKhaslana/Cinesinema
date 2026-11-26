import { useMemo, useState } from "react";
import {
  CINEMA_STUDIOS,
  SAMPLE_FILMS,
  SHOWTIMES,
  type CinemaStudioSpec,
  type StudioId,
  formatIdr,
  generateStudioSeats,
  zoneLabelId,
} from "../data/studios";
import { type CameraViewMode, CinemaStage3D } from "../components/CinemaStage3D";
import { SeatMap2D } from "../components/SeatMap2D";
import { BookingModal } from "../components/BookingModal";

interface BookingPageProps {
  initialStudioId: StudioId;
  initialShowtime: string;
  initialSeatId?: string;
  onNavigateLanding: () => void;
}

export function BookingPage({
  initialStudioId,
  initialShowtime,
  initialSeatId,
  onNavigateLanding,
}: BookingPageProps) {
  const [studioId, setStudioId] = useState<StudioId>(initialStudioId);
  const [filmId, setFilmId] = useState<string>(SAMPLE_FILMS[0].id);
  const [showtime, setShowtime] = useState<string>(initialShowtime);
  const [viewMode, setViewMode] = useState<CameraViewMode>("pov");
  const [houseLightsOn, setHouseLightsOn] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);

  const [userBookedByStudio, setUserBookedByStudio] = useState<Record<string, Set<string>>>({});
  const [allEmptyByStudio, setAllEmptyByStudio] = useState<Record<string, boolean>>({});

  const studio: CinemaStudioSpec = useMemo(
    () => CINEMA_STUDIOS.find((s) => s.id === studioId) ?? CINEMA_STUDIOS[0],
    [studioId]
  );

  const activeFilm = useMemo(
    () => SAMPLE_FILMS.find((f) => f.id === filmId) ?? SAMPLE_FILMS[0],
    [filmId]
  );

  const { seats, bestSeatId } = useMemo(() => generateStudioSeats(studio), [studio]);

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

  const [selectedByStudio, setSelectedByStudio] = useState<Record<string, string>>(() =>
    initialSeatId ? { [initialStudioId]: initialSeatId } : {}
  );
  const [compareByStudio, setCompareByStudio] = useState<Record<string, string | null>>({});

  const requestedSeatId = selectedByStudio[studio.id];
  const activeSeatId =
    requestedSeatId && !occupiedIds.has(requestedSeatId)
      ? requestedSeatId
      : firstAvailableSweetSeat.id;

  const selectedSeat = useMemo(
    () => seats.find((s) => s.id === activeSeatId) ?? firstAvailableSweetSeat,
    [activeSeatId, firstAvailableSweetSeat, seats]
  );

  const compareSeatId = compareByStudio[studio.id] ?? null;
  const compareSeat = useMemo(
    () => (compareSeatId ? seats.find((s) => s.id === compareSeatId) ?? null : null),
    [compareSeatId, seats]
  );

  const handleSeatClick = (seatId: string) => {
    if (occupiedIds.has(seatId)) return;
    if (compareMode) {
      setCompareByStudio((prev) => ({ ...prev, [studio.id]: seatId }));
      setCompareMode(false);
      return;
    }
    setSelectedByStudio((prev) => ({ ...prev, [studio.id]: seatId }));
    setViewMode("pov");
  };

  const handleJumpBestSeat = () => {
    const target = firstAvailableSweetSeat;
    setSelectedByStudio((prev) => ({ ...prev, [studio.id]: target.id }));
    setViewMode("pov");
  };

  const handleSwapCompareToActive = () => {
    if (!compareSeat) return;
    const prevSelected = selectedSeat.id;
    setSelectedByStudio((prev) => ({ ...prev, [studio.id]: compareSeat.id }));
    setCompareByStudio((prev) => ({ ...prev, [studio.id]: prevSelected }));
    setViewMode("pov");
  };

  const handleConfirmBooked = (seatId: string) => {
    setUserBookedByStudio((prev) => {
      const next = new Set(prev[studio.id] ?? []);
      next.add(seatId);
      return { ...prev, [studio.id]: next };
    });
  };

  const availableCount = seats.length - occupiedIds.size;
  const currentPrice = selectedSeat.isVip ? studio.vipPriceIdr : studio.ticketPriceIdr;

  return (
    <div className="booking-shell">
      <header className="booking-topbar">
        <div className="booking-brand-row">
          <button
            type="button"
            className="btn-back-landing"
            onClick={onNavigateLanding}
          >
            Kembali ke Pratinjau
          </button>
          <div>
            <h1 className="booking-brand-title">CINESINEMA · PESAN TIKET</h1>
            <p className="booking-brand-sub">
              Halaman simulasi pembelian kursi dengan pratinjau 3D Seat POV real-time
            </p>
          </div>
        </div>

        <nav className="studio-tabs" aria-label="Pilih Studio Bioskop">
          {CINEMA_STUDIOS.map((st) => {
            const active = st.id === studio.id;
            return (
              <button
                key={st.id}
                type="button"
                className={`studio-tab ${active ? "active" : ""}`}
                onClick={() => setStudioId(st.id)}
                aria-pressed={active}
              >
                {st.shortName}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="main-workspace" data-ui>
        <section className="stage-column">
          <div className="stage-header">
            <div className="studio-meta">
              <h2>
                {studio.studioName} · {activeFilm.title}
              </h2>
              <p>
                {studio.sampleLocations} · {activeFilm.genre} ({activeFilm.durationMin} menit,{" "}
                {activeFilm.rating})
              </p>
            </div>

            <div className="stage-actions">
              <button
                type="button"
                className={`btn ${houseLightsOn ? "btn-active" : ""}`}
                onClick={() => setHouseLightsOn((v) => !v)}
              >
                {houseLightsOn ? "Gelapkan Lampu" : "Nyalakan Lampu"}
              </button>

              <button type="button" className="btn btn-primary" onClick={handleJumpBestSeat}>
                Sweet Spot ({firstAvailableSweetSeat.id})
              </button>
            </div>
          </div>

          <CinemaStage3D
            studio={studio}
            seats={seats}
            selectedSeat={selectedSeat}
            compareSeat={compareSeat}
            occupiedIds={occupiedIds}
            viewMode={viewMode}
            houseLightsOn={houseLightsOn}
            filmTitle={activeFilm.title}
            onSelectSeat={handleSeatClick}
            onViewModeChange={setViewMode}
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
              <p className="metric-label">Skor Kenyamanan</p>
              <p className="metric-val">{selectedSeat.comfortScore}/100</p>
              <p className="metric-sub">{zoneLabelId(selectedSeat.zone)}</p>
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
                  onClick={() => setFilmId(film.id)}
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
              <h2 className="panel-title">Pilih Kursi Studio</h2>
              <span className="tabular-sub">
                {availableCount}/{seats.length} kosong
              </span>
            </div>

            <SeatMap2D
              studio={studio}
              seats={seats}
              selectedSeatId={selectedSeat.id}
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
                {compareMode ? "Klik kursi kedua di peta..." : "Bandingkan Kursi"}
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
            </div>
          </section>

          {compareSeat && (
            <section className="panel-card" aria-label="Perbandingan Dua Kursi">
              <div className="panel-head">
                <h2 className="panel-title">Perbandingan Kursi</h2>
                <button type="button" className="btn" onClick={handleSwapCompareToActive}>
                  Tukar POV ke {compareSeat.id}
                </button>
              </div>
              <div className="compare-grid">
                <div className="compare-col" style={{ borderColor: "var(--seat-selected)" }}>
                  <strong>POV: {selectedSeat.id}</strong>
                  <p className="compare-line">Jarak: {selectedSeat.distanceM} m</p>
                  <p className="compare-line">Dongak: {selectedSeat.neckTiltDeg}°</p>
                  <p className="compare-line">Skor: {selectedSeat.comfortScore}/100</p>
                </div>
                <div className="compare-col" style={{ borderColor: "var(--seat-compare)" }}>
                  <strong>Banding: {compareSeat.id}</strong>
                  <p className="compare-line">Jarak: {compareSeat.distanceM} m</p>
                  <p className="compare-line">Dongak: {compareSeat.neckTiltDeg}°</p>
                  <p className="compare-line">Skor: {compareSeat.comfortScore}/100</p>
                </div>
              </div>
            </section>
          )}

          <section className="panel-card">
            <div className="panel-head">
              <h2 className="panel-title">Ringkasan Tiket Simulasi</h2>
              <span className="tabular-sub">Terbaik: {bestSeatId}</span>
            </div>

            <div className="checkout-summary">
              <div>
                <div className="checkout-seat-line">
                  Kursi {selectedSeat.id} ({selectedSeat.isVip ? "VIP" : "Reguler"})
                </div>
                <div className="tabular-sub">
                  {activeFilm.title} · {showtime} WIB
                </div>
              </div>
              <span className="price-big">{formatIdr(currentPrice)}</span>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ justifyContent: "center" }}
              onClick={() => setBookingOpen(true)}
            >
              Terbitkan Tiket Simulasi ({selectedSeat.id})
            </button>
          </section>
        </aside>
      </main>

      <BookingModal
        open={bookingOpen}
        studio={studio}
        seat={selectedSeat}
        showtime={showtime}
        filmTitle={activeFilm.title}
        onClose={() => setBookingOpen(false)}
        onConfirmBooked={handleConfirmBooked}
      />
    </div>
  );
}
