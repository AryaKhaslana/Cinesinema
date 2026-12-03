import { useEffect, useMemo, useRef, useState } from "react";
import {
  CINEMA_STUDIOS,
  CITY_FILTERS,
  SHOWTIMES,
  type CityFilter,
  type ProjectionSceneMode,
  type StudioId,
  formatIdr,
  generateStudioSeats,
  getCenterSeatForRow,
  seatPersonaLabel,
  zoneLabelId,
} from "../data/studios";
import { type CameraViewMode, CinemaStage3D } from "../components/CinemaStage3D";
import { StudioCrossSection } from "../components/StudioCrossSection";
import { exportStoryCardPng } from "../utils/storyCard";

interface LandingPageProps {
  onNavigateBooking: (studioId: StudioId, showtime: string, seatId?: string) => void;
}

type IntroPhase = "loading" | "docking" | "ready";

export function LandingPage({ onNavigateBooking }: LandingPageProps) {
  const [heroStudioId, setHeroStudioId] = useState<StudioId>("xxi-deluxe");
  const [showcaseCity, setShowcaseCity] = useState<CityFilter>("Semua");
  const [showcaseStudioId, setShowcaseStudioId] = useState<StudioId>("xxi-imax");
  const [calcStudioId, setCalcStudioId] = useState<StudioId>("xxi-deluxe");
  const [calcRowIdx, setCalcRowIdx] = useState<number>(6);
  const [ctaStudioId, setCtaStudioId] = useState<StudioId>("xxi-deluxe");
  const [ctaShowtime, setCtaShowtime] = useState<string>("19:30");

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  const [introPhase, setIntroPhase] = useState<IntroPhase>(
    prefersReducedMotion ? "ready" : "loading"
  );
  const [loadPct, setLoadPct] = useState<number>(prefersReducedMotion ? 100 : 12);
  const [sceneMounted, setSceneMounted] = useState(false);
  const [dockRect, setDockRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  const heroAnchorRef = useRef<HTMLDivElement | null>(null);
  const heroCaptureRef = useRef<(() => string | null) | null>(null);

  const [heroViewMode, setHeroViewMode] = useState<CameraViewMode>(
    prefersReducedMotion ? "topdown" : "intro"
  );
  const [heroLightsOn, setHeroLightsOn] = useState(false);
  const [heroHeatmap, setHeroHeatmap] = useState(false);
  const [heroFrontViewers, setHeroFrontViewers] = useState(false);
  const [heroSceneMode, setHeroSceneMode] = useState<ProjectionSceneMode>("cinematic");
  const [heroTourActive, setHeroTourActive] = useState(false);
  const [heroExportingStory, setHeroExportingStory] = useState(false);

  const heroStudio = useMemo(
    () => CINEMA_STUDIOS.find((s) => s.id === heroStudioId) ?? CINEMA_STUDIOS[0],
    [heroStudioId]
  );
  const { seats: heroSeats, bestSeatId: heroBestId } = useMemo(
    () => generateStudioSeats(heroStudio),
    [heroStudio]
  );

  const [heroSeatByStudio, setHeroSeatByStudio] = useState<Record<string, string>>({});
  const activeHeroSeatId = heroSeatByStudio[heroStudio.id] ?? heroBestId;
  const activeHeroSeat = useMemo(
    () => heroSeats.find((s) => s.id === activeHeroSeatId) ?? heroSeats[0],
    [activeHeroSeatId, heroSeats]
  );

  const emptyOccupied = useMemo(() => new Set<string>(), []);

  const filteredShowcaseStudios = useMemo(() => {
    if (showcaseCity === "Semua") return CINEMA_STUDIOS;
    return CINEMA_STUDIOS.filter((s) => s.cities.includes(showcaseCity));
  }, [showcaseCity]);

  const showcaseStudio = useMemo(() => {
    const found = filteredShowcaseStudios.find((s) => s.id === showcaseStudioId);
    return found ?? filteredShowcaseStudios[0] ?? CINEMA_STUDIOS[0];
  }, [filteredShowcaseStudios, showcaseStudioId]);

  const calcStudio = useMemo(
    () => CINEMA_STUDIOS.find((s) => s.id === calcStudioId) ?? CINEMA_STUDIOS[0],
    [calcStudioId]
  );
  const { seats: calcSeats } = useMemo(() => generateStudioSeats(calcStudio), [calcStudio]);
  const safeCalcRow = Math.min(calcRowIdx, calcStudio.rows - 1);
  const calcSeat = useMemo(
    () => getCenterSeatForRow(calcSeats, safeCalcRow),
    [calcSeats, safeCalcRow]
  );

  useEffect(() => {
    if (introPhase !== "loading") return;
    const start = performance.now();
    const duration = 1450;
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setLoadPct(Math.round(12 + eased * 88));

      if (ratio < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        const rect = heroAnchorRef.current?.getBoundingClientRect();
        if (rect && rect.width > 80 && rect.height > 80) {
          setDockRect({
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          });
          setIntroPhase("docking");
          setHeroViewMode("topdown");
        } else {
          setIntroPhase("ready");
          setHeroViewMode("topdown");
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [introPhase]);

  useEffect(() => {
    if (introPhase !== "docking") return;
    const timer = window.setTimeout(() => {
      setIntroPhase("ready");
    }, 860);
    return () => window.clearTimeout(timer);
  }, [introPhase]);

  useEffect(() => {
    if (introPhase === "loading") {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [introPhase]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const targets = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  const handleSkipIntro = () => {
    setLoadPct(100);
    setHeroViewMode("topdown");
    setIntroPhase("ready");
  };

  const handleHeroSeatPick = (seatId: string) => {
    setHeroTourActive(false);
    setHeroSeatByStudio((prev) => ({ ...prev, [heroStudio.id]: seatId }));
    setHeroViewMode("pov");
  };

  const handleHeroTour = () => {
    if (heroTourActive) {
      setHeroTourActive(false);
      setHeroViewMode("pov");
      return;
    }
    setHeroSeatByStudio((prev) => ({ ...prev, [heroStudio.id]: heroBestId }));
    setHeroViewMode("pov");
    setHeroTourActive(true);
  };

  const handleHeroStoryExport = async () => {
    const snap = heroCaptureRef.current?.();
    if (!snap) return;
    setHeroExportingStory(true);
    try {
      await exportStoryCardPng({
        povSnapshotDataUrl: snap,
        studio: heroStudio,
        branchName: heroStudio.branches[0]?.mallName,
        seat: activeHeroSeat,
      });
    } finally {
      setHeroExportingStory(false);
    }
  };

  const quickPresetSeats = useMemo(() => {
    const front = heroSeats.find(
      (s) => s.rowIndex === 0 && s.colNumber === Math.ceil(heroStudio.cols / 2)
    );
    const best = heroSeats.find((s) => s.id === heroBestId);
    const back = heroSeats.find(
      (s) =>
        s.rowIndex === heroStudio.rows - 1 && s.colNumber === Math.ceil(heroStudio.cols / 2)
    );
    return [
      front ? { label: `Depan ${front.id}`, seatId: front.id } : null,
      best ? { label: `Sweet Spot ${best.id}`, seatId: best.id } : null,
      back ? { label: `Belakang ${back.id}`, seatId: back.id } : null,
    ].filter((x): x is { label: string; seatId: string } => x !== null);
  }, [heroBestId, heroSeats, heroStudio.cols, heroStudio.rows]);

  const portalStyle: React.CSSProperties | undefined =
    introPhase === "loading"
      ? {
          position: "fixed",
          top: "50%",
          left: "50%",
          width: "min(860px, 92vw)",
          height: "min(500px, 56vh)",
          transform: "translate(-50%, -50%)",
          zIndex: 70,
        }
      : introPhase === "docking" && dockRect
        ? {
            position: "fixed",
            top: `${dockRect.top}px`,
            left: `${dockRect.left}px`,
            width: `${dockRect.width}px`,
            height: `${dockRect.height}px`,
            transform: "translate(0, 0)",
            zIndex: 70,
            transition:
              "top 820ms cubic-bezier(0.22, 1, 0.36, 1), left 820ms cubic-bezier(0.22, 1, 0.36, 1), width 820ms cubic-bezier(0.22, 1, 0.36, 1), height 820ms cubic-bezier(0.22, 1, 0.36, 1), transform 820ms cubic-bezier(0.22, 1, 0.36, 1)",
          }
        : undefined;

  return (
    <div className="landing-root">
      {introPhase !== "ready" && (
        <div
          className={`intro-curtain ${introPhase === "docking" ? "is-fading" : ""}`}
          aria-hidden={introPhase === "docking"}
        >
          <div className="intro-top-bar">
            <span className="intro-wordmark">CINESINEMA</span>
            <button type="button" className="intro-skip-btn" onClick={handleSkipIntro}>
              Lewati Pratinjau
            </button>
          </div>

          <div className="intro-bottom-bar">
            <div className="intro-status">
              <span className="intro-studio-tag">
                {sceneMounted ? `STUDIO ${heroStudio.shortName} SIAP` : "MERAKIT AUDITORIUM 3D"}
              </span>
              <div className="intro-progress-track">
                <div className="intro-progress-fill" style={{ width: `${loadPct}%` }} />
              </div>
            </div>
            <span className="intro-pct">{loadPct}%</span>
          </div>
        </div>
      )}

      {/* Top Navigation: plain brutalist bar, wordmark + 3 links + 1 primary action */}
      <header className="landing-nav">
        <a
          href="#top"
          className="nav-wordmark"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          CINESINEMA
        </a>

        <nav className="nav-links" aria-label="Navigasi Halaman Utama">
          <a href="#studio-ref">Referensi Studio</a>
          <a href="#cara-kerja">Cara Kerja</a>
          <a href="#kalkulator">Ukur Jarak</a>
        </nav>

        <button
          type="button"
          className="btn-brutal btn-brutal-accent"
          onClick={() => onNavigateBooking(heroStudio.id, "19:30", activeHeroSeat.id)}
        >
          Pesan Tiket
        </button>
      </header>

      {/* HERO: Brutalist Oversized Display Left + Elevated Top-Down 3D Studio Right */}
      <section id="top" className="hero-band">
        <div className="hero-grid">
          <div className={`hero-left ${introPhase === "ready" ? "is-revealed" : ""}`}>
            <h1 className="hero-headline">
              <span className="mask-line">
                <span className="mask-inner mask-d1">Cek kursi</span>
              </span>
              <span className="mask-line">
                <span className="mask-inner mask-d2">sebelum pesan.</span>
              </span>
            </h1>

            <p className="hero-support">
              Uji sudut pandang 3D, heatmap kenyamanan, dan halangan penonton depan di 6 studio
              XXI, CGV, dan Cinepolis sebelum membeli tiket.
            </p>

            <div className="hero-cta-row">
              <button
                type="button"
                className="btn-brutal btn-brutal-accent btn-brutal-lg"
                onClick={() => onNavigateBooking(heroStudio.id, "19:30", activeHeroSeat.id)}
              >
                Buka Halaman Pesan Tiket
              </button>
              <a href="#studio-ref" className="btn-brutal btn-brutal-ghost btn-brutal-lg">
                Lihat 6 Format Studio
              </a>
            </div>

            <div className="hero-studio-picker" role="group" aria-label="Pilih Studio di Pratinjau Hero">
              {CINEMA_STUDIOS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`studio-chip ${heroStudio.id === st.id ? "active" : ""}`}
                  onClick={() => {
                    setHeroStudioId(st.id);
                    setHeroViewMode("topdown");
                  }}
                >
                  {st.shortName}
                </button>
              ))}
            </div>
          </div>

          <div className="hero-right">
            <div ref={heroAnchorRef} className="hero-stage-anchor">
              <div
                className={`hero-stage-portal ${introPhase !== "ready" ? "is-floating" : ""}`}
                style={portalStyle}
              >
                <CinemaStage3D
                  studio={heroStudio}
                  seats={heroSeats}
                  selectedSeat={activeHeroSeat}
                  compareSeat={null}
                  occupiedIds={emptyOccupied}
                  viewMode={heroViewMode}
                  houseLightsOn={heroLightsOn}
                  heatmapMode={heroHeatmap}
                  showFrontViewers={heroFrontViewers}
                  screenScene={heroSceneMode}
                  tourActive={heroTourActive}
                  capturePovRef={heroCaptureRef}
                  compactHud
                  interactive={introPhase === "ready"}
                  onSelectSeat={handleHeroSeatPick}
                  onViewModeChange={(mode) => {
                    setHeroTourActive(false);
                    setHeroViewMode(mode);
                  }}
                  onTourEnd={() => setHeroTourActive(false)}
                  onSceneReady={() => setSceneMounted(true)}
                />
              </div>
            </div>

            <div className="hero-metric-overlap" data-ui>
              <div className="hero-metric-main">
                <span className="hero-metric-seat">
                  <span className="hero-metric-dot" aria-hidden="true" />
                  Row {activeHeroSeat.rowLabel}, Seat {activeHeroSeat.colNumber}
                </span>
                <span className="hero-metric-score">{activeHeroSeat.comfortScore}/100</span>
              </div>
              <p className="hero-metric-sub">
                {seatPersonaLabel(activeHeroSeat, heroStudio)} · {activeHeroSeat.distanceM} m · Dongak{" "}
                {activeHeroSeat.neckTiltDeg > 0
                  ? `+${activeHeroSeat.neckTiltDeg}°`
                  : `${activeHeroSeat.neckTiltDeg}°`}
              </p>
            </div>

            <div className="hero-quick-bar">
              {quickPresetSeats.map((item) => (
                <button
                  key={item.seatId}
                  type="button"
                  className={`quick-seat-btn ${activeHeroSeat.id === item.seatId ? "active" : ""}`}
                  onClick={() => handleHeroSeatPick(item.seatId)}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                className={`quick-seat-btn ${heroTourActive ? "active" : ""}`}
                onClick={handleHeroTour}
              >
                {heroTourActive ? "Stop Tur" : "Tur Sinematik"}
              </button>
              <button
                type="button"
                className={`quick-seat-btn ${heroSceneMode === "countdown" ? "active" : ""}`}
                onClick={() =>
                  setHeroSceneMode((m) => (m === "countdown" ? "cinematic" : "countdown"))
                }
              >
                Countdown 3·2·1
              </button>
              <button
                type="button"
                className={`quick-seat-btn ${heroHeatmap ? "active" : ""}`}
                onClick={() => setHeroHeatmap((v) => !v)}
              >
                Heatmap 3D
              </button>
              <button
                type="button"
                className={`quick-seat-btn ${heroFrontViewers ? "active" : ""}`}
                onClick={() => setHeroFrontViewers((v) => !v)}
              >
                Penonton Depan
              </button>
              <button
                type="button"
                className={`quick-seat-btn ${heroLightsOn ? "active" : ""}`}
                onClick={() => setHeroLightsOn((v) => !v)}
              >
                {heroLightsOn ? "Gelapkan" : "Lampu"}
              </button>
              <button
                type="button"
                className="quick-seat-btn quick-seat-story"
                disabled={heroExportingStory}
                onClick={() => void handleHeroStoryExport()}
              >
                {heroExportingStory ? "Simpan Story..." : "Story WA 9:16"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: SHOWCASE (Apple keynote light contrast band) */}
      <section id="studio-ref" className="band-paper" data-reveal>
        <div className="band-inner showcase-layout">
          <div className="showcase-head-row">
            <h2 className="section-head-dark">Enam format studio.</h2>
            <div className="showcase-head-right">
              <p className="section-lead-dark">
                Filter kota atau klik nama studio untuk membandingkan layar datar, IMAX lengkung,
                recliner The Premiere, dan sofa Velvet Class.
              </p>
              <div className="showcase-city-bar" role="group" aria-label="Filter Kota Studio">
                {CITY_FILTERS.map((city) => (
                  <button
                    key={city}
                    type="button"
                    className={`showcase-city-btn ${showcaseCity === city ? "active" : ""}`}
                    onClick={() => setShowcaseCity(city)}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="showcase-stage">
            <div className="showcase-type-stack" role="tablist" aria-label="Pilih Referensi Studio">
              {filteredShowcaseStudios.map((st) => {
                const isSelected = st.id === showcaseStudio.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`stack-display-btn ${isSelected ? "is-active" : ""}`}
                    onClick={() => setShowcaseStudioId(st.id)}
                  >
                    {st.shortName}
                  </button>
                );
              })}
            </div>

            <div className="showcase-overlap-object">
              <StudioCrossSection studio={showcaseStudio} />
            </div>
          </div>

          <div className="showcase-facts">
            <div>
              <h3 className="showcase-fact-title">{showcaseStudio.studioName}</h3>
              <p className="showcase-fact-body">{showcaseStudio.tagline}</p>
            </div>
            <div className="showcase-fact-meta">
              <p className="showcase-fact-line">
                {showcaseStudio.branches.map((b) => b.mallName).join(" · ")}
              </p>
              <p className="showcase-fact-tip">
                Tips komunitas ({showcaseStudio.branches[0].recommendedRows}):{" "}
                {showcaseStudio.branches[0].communityTip}
              </p>
              <p className="showcase-fact-line">
                Tarif referensi mulai {formatIdr(showcaseStudio.ticketPriceIdr)}
                {showcaseStudio.vipPriceIdr > showcaseStudio.ticketPriceIdr
                  ? ` · VIP ${formatIdr(showcaseStudio.vipPriceIdr)}`
                  : ""}
              </p>
              <button
                type="button"
                className="btn-brutal btn-brutal-dark"
                onClick={() => onNavigateBooking(showcaseStudio.id, "19:30")}
              >
                Coba {showcaseStudio.shortName} di Halaman Pesan
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: HOW IT WORKS (Stages as one proportional bar) */}
      <section id="cara-kerja" className="band-obsidian" data-reveal>
        <div className="band-inner">
          <h2 className="section-head-light">Tiga tahap tanpa tebak.</h2>

          <div className="stages-bar-wrap" data-ui>
            <div className="stage-seg stage-seg-gold" style={{ flexGrow: 15 }}>
              <span className="stage-duration">5 detik</span>
              <span className="stage-name">Pilih Studio</span>
            </div>
            <div className="stage-seg stage-seg-paper" style={{ flexGrow: 50 }}>
              <span className="stage-duration">20 detik</span>
              <span className="stage-name">Uji POV 3D, Heatmap &amp; Tinggi Badan</span>
            </div>
            <div className="stage-seg stage-seg-red" style={{ flexGrow: 35 }}>
              <span className="stage-duration">15 detik</span>
              <span className="stage-name">Pesan 1-6 Kursi &amp; Bagikan Link</span>
            </div>
          </div>

          <div className="stages-clauses">
            <p>
              Pertama, pilih salah satu dari 6 studio referensi Indonesia, mulai dari reguler sampai
              IMAX, The Premiere, dan Velvet Class.
            </p>
            <p>
              Kedua, klik kursi dari sudut atas 3D untuk cek sudut dongak leher, nyalakan heatmap
              warna, atau uji halangan penonton depan.
            </p>
            <p>
              Ketiga, buka halaman pesan tiket khusus untuk pilih sampai 6 kursi sekaligus, bagikan
              link POV ke teman, dan buat QR simulasi.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 3: STATS / ERGONOMICS (Figure set by a slider, flooded XXI Gold field) */}
      <section id="kalkulator" className="band-gold" data-reveal>
        <div className="band-inner calc-layout">
          <div className="calc-top">
            <h2 className="calc-heading">Duduk di baris mana hari ini?</h2>

            <div className="calc-controls" data-ui>
              <div className="calc-studio-tabs">
                {CINEMA_STUDIOS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`calc-studio-btn ${calcStudio.id === st.id ? "active" : ""}`}
                    onClick={() => {
                      setCalcStudioId(st.id);
                      setCalcRowIdx((prev) => Math.min(prev, st.rows - 1));
                    }}
                  >
                    {st.shortName}
                  </button>
                ))}
              </div>

              <label className="calc-slider-label" htmlFor="row-slider">
                <span>
                  Baris {calcSeat.rowLabel} (Kursi tengah {calcSeat.id})
                </span>
                <strong>{zoneLabelId(calcSeat.zone)}</strong>
              </label>

              <input
                id="row-slider"
                type="range"
                min={0}
                max={calcStudio.rows - 1}
                step={1}
                value={safeCalcRow}
                onChange={(e) => setCalcRowIdx(Number(e.target.value))}
                className="calc-range"
              />
            </div>
          </div>

          <div className="calc-bottom">
            <div className="calc-giant-wrap">
              <span className="calc-giant-num">{calcSeat.distanceM.toFixed(1)}</span>
              <span className="calc-giant-unit">meter</span>
            </div>

            <div className="calc-formula-note">
              <p className="calc-submetrics">
                <strong>{seatPersonaLabel(calcSeat, calcStudio)}</strong> · Dongak{" "}
                <strong>
                  {calcSeat.neckTiltDeg > 0 ? `+${calcSeat.neckTiltDeg}°` : `${calcSeat.neckTiltDeg}°`}
                </strong>{" "}
                · FOV <strong>{calcSeat.screenFovDeg}°</strong> · Skor{" "}
                <strong>{calcSeat.comfortScore}/100</strong>
              </p>
              <p className="calc-explain">
                Dihitung dari koordinat fisik titik mata kursi ({calcSeat.eyeY.toFixed(2)}m di atas
                lantai) ke pusat layar {calcStudio.screenWidthM.toFixed(1)}m x{" "}
                {calcStudio.screenHeightM.toFixed(1)}m mengacu rentang pandang nyaman SMPTE/THX.
              </p>
              <button
                type="button"
                className="btn-brutal btn-brutal-dark"
                onClick={() => onNavigateBooking(calcStudio.id, "19:30", calcSeat.id)}
              >
                Duduk di Kursi {calcSeat.id} (POV 3D)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: CTA (First step already open) */}
      <section className="band-red" data-reveal>
        <div className="band-inner cta-split">
          <div className="cta-left">
            <h2 className="cta-headline">
              Pesan kursi
              <br />
              tanpa zonk.
            </h2>
            <p className="cta-body">
              Halaman pembelian tiket terpisah menyediakan multi-seat sampai 6 kursi, slider tinggi
              badan, tombol bagikan POV, dan e-ticket QR lokal.
            </p>
          </div>

          <div className="cta-dialog" data-ui>
            <h3 className="cta-dialog-title">Mulai Sesi Pesan Tiket</h3>

            <div className="cta-field">
              <label htmlFor="cta-studio-select">Pilih Studio Referensi</label>
              <select
                id="cta-studio-select"
                className="cta-select"
                value={ctaStudioId}
                onChange={(e) => setCtaStudioId(e.target.value as StudioId)}
              >
                {CINEMA_STUDIOS.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.studioName} ({formatIdr(st.ticketPriceIdr)})
                  </option>
                ))}
              </select>
            </div>

            <div className="cta-field">
              <span className="cta-label">Pilih Jam Tayang Simulasi</span>
              <div className="cta-time-grid">
                {SHOWTIMES.map((time) => (
                  <button
                    key={time}
                    type="button"
                    className={`cta-time-btn ${ctaShowtime === time ? "active" : ""}`}
                    onClick={() => setCtaShowtime(time)}
                  >
                    {time} WIB
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn-brutal btn-brutal-accent btn-brutal-full"
              onClick={() => onNavigateBooking(ctaStudioId, ctaShowtime)}
            >
              Lanjut ke Halaman Pesan Tiket
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 5: FOOTER (Contact as the headline, flooded obsidian field) */}
      <footer className="band-footer">
        <div className="band-inner footer-layout">
          <div className="footer-top">
            <div className="footer-notes">
              <span className="footer-wordmark">CINESINEMA</span>
              <p>
                Simulasi pratinjau 3D Seat POV dan referensi 6 format studio bioskop Indonesia
                berbasis Three.js + React.
              </p>
            </div>
            <a
              href="#top"
              className="footer-top-link"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Kembali ke Atas
            </a>
          </div>

          <a
            href="https://github.com/AryaKhaslana/Cinesinema"
            target="_blank"
            rel="noreferrer"
            className="footer-giant-link"
          >
            CINESINEMA
          </a>

          <div className="footer-meta-row">
            <div className="footer-mini-links">
              <a href="#studio-ref">Referensi Studio</a>
              <button
                type="button"
                className="footer-inline-btn"
                onClick={() => onNavigateBooking(heroStudio.id, "19:30")}
              >
                Halaman Pesan Tiket
              </button>
              <a
                href="https://github.com/AryaKhaslana/Cinesinema"
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </a>
            </div>
            <span>Simulasi Edukasi &amp; Portofolio WebGL</span>
            <span>Indonesia · 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
