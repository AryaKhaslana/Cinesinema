import { type CinemaStudioSpec, type ComputedSeat, zoneLabelId } from "../data/studios";

interface SeatMap2DProps {
  studio: CinemaStudioSpec;
  seats: ComputedSeat[];
  selectedSeatId: string | null;
  compareSeatId: string | null;
  compareMode: boolean;
  occupiedIds: Set<string>;
  onSelectSeat: (seatId: string) => void;
}

export function SeatMap2D({
  studio,
  seats,
  selectedSeatId,
  compareSeatId,
  compareMode,
  occupiedIds,
  onSelectSeat,
}: SeatMap2DProps) {
  const rows: ComputedSeat[][] = [];
  for (let r = 0; r < studio.rows; r++) {
    rows.push(seats.filter((s) => s.rowIndex === r));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="screen-bar-2d">LAYAR ({studio.screenWidthM.toFixed(1)}m)</div>

      <div className="seat-map-scroll" role="region" aria-label="Peta Kursi 2D">
        <div className="seat-map-rows">
          {rows.map((rowSeats) => {
            const rowLabel = rowSeats[0]?.rowLabel ?? "";
            return (
              <div key={rowLabel} className="seat-row">
                <span className="row-code">{rowLabel}</span>
                {rowSeats.map((seat) => {
                  const isOcc = occupiedIds.has(seat.id);
                  const isSelected = seat.id === selectedSeatId;
                  const isCompared = seat.id === compareSeatId;
                  const classes = [
                    "seat-btn",
                    seat.isVip ? "vip" : "",
                    seat.zone === "sweet-spot" ? "sweet" : "",
                    isOcc ? "occupied" : "",
                    isSelected ? "selected" : "",
                    isCompared ? "compared" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  const statusText = isOcc
                    ? "Terisi"
                    : isSelected
                      ? "Dipilih"
                      : isCompared
                        ? "Pembanding"
                        : zoneLabelId(seat.zone);

                  return (
                    <span key={seat.id} style={{ display: "inline-flex", alignItems: "center" }}>
                      <button
                        type="button"
                        disabled={isOcc}
                        className={classes}
                        onClick={() => onSelectSeat(seat.id)}
                        aria-label={`Kursi ${seat.id}, ${statusText}, jarak ${seat.distanceM} meter`}
                        aria-pressed={isSelected || (compareMode && isCompared)}
                        title={`${seat.id} · ${seat.distanceM}m · ${statusText}`}
                      >
                        {seat.colNumber}
                      </button>
                      {studio.aisleAfterCols.includes(seat.colNumber) && (
                        <span className="aisle-gap" aria-hidden="true" />
                      )}
                    </span>
                  );
                })}
                <span className="row-code">{rowLabel}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="legend-row">
        <span className="legend-item">
          <span className="swatch" style={{ background: "var(--seat-available)" }} />
          Tersedia
        </span>
        <span className="legend-item">
          <span
            className="swatch"
            style={{ background: "var(--seat-available)", border: "1px solid var(--accent-brass)" }}
          />
          Sweet Spot
        </span>
        <span className="legend-item">
          <span className="swatch" style={{ background: "var(--seat-selected)" }} />
          POV Aktif
        </span>
        <span className="legend-item">
          <span className="swatch" style={{ background: "var(--seat-compare)" }} />
          Pembanding
        </span>
        <span className="legend-item">
          <span className="swatch" style={{ background: "var(--seat-occupied)" }} />
          Terisi
        </span>
      </div>
    </div>
  );
}
