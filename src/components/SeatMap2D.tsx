import { type CinemaStudioSpec, type ComputedSeat, zoneLabelId } from "../data/studios";

interface SeatMap2DProps {
  studio: CinemaStudioSpec;
  seats: ComputedSeat[];
  selectedSeatId: string | null;
  selectedSeatIds?: string[];
  compareSeatId: string | null;
  compareMode: boolean;
  occupiedIds: Set<string>;
  onSelectSeat: (seatId: string) => void;
}

export function SeatMap2D({
  studio,
  seats,
  selectedSeatId,
  selectedSeatIds,
  compareSeatId,
  compareMode,
  occupiedIds,
  onSelectSeat,
}: SeatMap2DProps) {
  const rows: ComputedSeat[][] = [];
  for (let r = 0; r < studio.rows; r++) {
    rows.push(seats.filter((s) => s.rowIndex === r));
  }

  const cartSet = new Set(
    selectedSeatIds && selectedSeatIds.length > 0
      ? selectedSeatIds
      : selectedSeatId
        ? [selectedSeatId]
        : []
  );

  const hasVipRows = studio.vipLastRows > 0;
  const hasCompanion = cartSet.size > 1;
  const hasCompare = Boolean(compareSeatId);

  // Normalize seat X coordinates across the studio for smooth amphitheater curvature
  const maxAbsX = Math.max(
    1,
    ...seats.map((s) => Math.abs(s.x))
  );

  return (
    <div className="apple-seatmap-wrap">
      {/* Curved Glowing Cinema Screen Arc (Focal glow #1) */}
      <div className="apple-screen-arc" aria-hidden="true">
        <svg viewBox="0 0 360 44" className="apple-screen-svg" preserveAspectRatio="none">
          <defs>
            <linearGradient id="screenArcStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="18%" stopColor="rgba(245,245,247,0.45)" />
              <stop offset="50%" stopColor="rgba(255,252,245,0.95)" />
              <stop offset="82%" stopColor="rgba(245,245,247,0.45)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
            <radialGradient id="screenArcGlow" cx="50%" cy="15%" r="55%">
              <stop offset="0%" stopColor="rgba(245, 240, 225, 0.16)" />
              <stop offset="100%" stopColor="rgba(245, 240, 225, 0)" />
            </radialGradient>
          </defs>
          <path d="M 24 24 Q 180 0 336 24 L 356 44 L 4 44 Z" fill="url(#screenArcGlow)" />
          <path
            d="M 24 24 Q 180 0 336 24"
            fill="none"
            stroke="url(#screenArcStroke)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        <span className="apple-screen-label">
          SCREEN · {studio.screenWidthM.toFixed(1)}M
        </span>
      </div>

      <div className="seat-map-scroll" role="region" aria-label="Peta Kursi 2D">
        <div className="seat-map-rows">
          {rows.map((rowSeats) => {
            const rowLabel = rowSeats[0]?.rowLabel ?? "";
            return (
              <div key={rowLabel} className="seat-row">
                <span className="row-code">{rowLabel}</span>
                <div className="seat-row-dots">
                  {rowSeats.map((seat) => {
                    const isOcc = occupiedIds.has(seat.id);
                    const isActivePov = seat.id === selectedSeatId;
                    const isInCart = cartSet.has(seat.id);
                    const isCompared = seat.id === compareSeatId;
                    const isPremiumVisual = hasVipRows
                      ? seat.isVip
                      : seat.zone === "sweet-spot";

                    const u = seat.x / maxAbsX; // -1..+1
                    const curveY = Math.round((1 - u * u) * 12);

                    const classes = [
                      "seat-dot-btn",
                      isPremiumVisual ? "is-premium" : "",
                      isOcc ? "occupied" : "",
                      isInCart && !isActivePov ? "companion" : "",
                      isActivePov ? "selected" : "",
                      isCompared ? "compared" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    const statusText = isOcc
                      ? "Terisi"
                      : isActivePov
                        ? "Kursi Anda (POV Aktif)"
                        : isInCart
                          ? "Dipilih (Rombongan)"
                          : isCompared
                            ? "Pembanding"
                            : isPremiumVisual
                              ? hasVipRows
                                ? "Premium"
                                : "Sweet Spot"
                              : zoneLabelId(seat.zone);

                    return (
                      <span
                        key={seat.id}
                        className="seat-dot-slot"
                        style={{ transform: `translateY(${curveY}px)` }}
                      >
                        <button
                          type="button"
                          disabled={isOcc}
                          className={classes}
                          onClick={() => onSelectSeat(seat.id)}
                          aria-label={`Kursi ${seat.id}, ${statusText}, jarak ${seat.distanceM} meter`}
                          aria-pressed={isInCart || (compareMode && isCompared)}
                          title={`${seat.id} · ${seat.distanceM}m · ${statusText}`}
                        >
                          <span className="seat-dot-core">
                            {isActivePov || isInCart || isCompared ? seat.colNumber : ""}
                          </span>
                        </button>
                        {studio.aisleAfterCols.includes(seat.colNumber) && (
                          <span className="aisle-gap" aria-hidden="true" />
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="apple-legend-row" aria-label="Legenda Status Kursi">
        <span className="legend-item">
          <span className="legend-dot legend-dot-free" />
          Tersedia
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot-booked" />
          Terisi
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot-premium" />
          {hasVipRows ? "Premium" : "Sweet Spot"}
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot-active" />
          Kursi Anda
        </span>
        {hasCompanion && (
          <span className="legend-item">
            <span className="legend-dot legend-dot-companion" />
            Rombongan
          </span>
        )}
        {hasCompare && (
          <span className="legend-item">
            <span className="legend-dot legend-dot-compare" />
            Pembanding
          </span>
        )}
      </div>
    </div>
  );
}

interface MiniSeatMapSvgProps {
  studio: CinemaStudioSpec;
  seats: ComputedSeat[];
  selectedSeatId: string;
  selectedSeatIds?: string[];
  occupiedIds: Set<string>;
}

/**
 * Miniature curved auditorium dot map displayed in the top-right corner
 * of the Apple frosted POV bottom sheet.
 */
export function MiniSeatMapSvg({
  studio,
  seats,
  selectedSeatId,
  selectedSeatIds,
  occupiedIds,
}: MiniSeatMapSvgProps) {
  const w = 92;
  const h = 68;
  const padX = 9;
  const topY = 16;
  const botY = 62;
  const maxAbsX = Math.max(1, ...seats.map((s) => Math.abs(s.x)));
  const cartSet = new Set(selectedSeatIds ?? [selectedSeatId]);
  const hasVipRows = studio.vipLastRows > 0;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      className="mini-seatmap-svg"
      aria-hidden="true"
    >
      <path
        d={`M ${padX + 4} 8 Q ${w / 2} 2 ${w - padX - 4} 8`}
        fill="none"
        stroke="rgba(245, 245, 247, 0.72)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {seats.map((seat) => {
        const u = seat.x / maxAbsX;
        const cx = w / 2 + u * (w / 2 - padX);
        const rowFrac = studio.rows > 1 ? seat.rowIndex / (studio.rows - 1) : 0.5;
        const curve = (1 - u * u) * 4.5;
        const cy = topY + rowFrac * (botY - topY) + curve;

        const isSel = seat.id === selectedSeatId;
        const isCart = cartSet.has(seat.id);
        const isOcc = occupiedIds.has(seat.id);
        const isPrem = hasVipRows ? seat.isVip : seat.zone === "sweet-spot";

        if (isSel) {
          return (
            <g key={seat.id}>
              <circle cx={cx} cy={cy} r={4.5} fill="rgba(245, 196, 94, 0.28)" />
              <circle cx={cx} cy={cy} r={2.3} fill="#f5c45e" />
            </g>
          );
        }
        return (
          <circle
            key={seat.id}
            cx={cx}
            cy={cy}
            r={isCart ? 1.8 : 1.25}
            fill={
              isCart
                ? "#d9ab50"
                : isOcc
                  ? "rgba(255,255,255,0.08)"
                  : isPrem
                    ? "rgba(92, 114, 173, 0.75)"
                    : "rgba(245, 245, 247, 0.24)"
            }
          />
        );
      })}
    </svg>
  );
}
