import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { type CinemaStudioSpec, type ComputedSeat, formatIdr } from "../data/studios";

interface BookingModalProps {
  open: boolean;
  studio: CinemaStudioSpec;
  seats: ComputedSeat[];
  showtime: string;
  filmTitle: string;
  onClose: () => void;
  onConfirmBooked: (seatIds: string[]) => void;
}

export function BookingModal({
  open,
  studio,
  seats,
  showtime,
  filmTitle,
  onClose,
  onConfirmBooked,
}: BookingModalProps) {
  const [viewerName, setViewerName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  const seatIds = seats.map((s) => s.id);
  const totalPrice = seats.reduce(
    (sum, s) => sum + (s.isVip ? studio.vipPriceIdr : studio.ticketPriceIdr),
    0
  );

  useEffect(() => {
    if (!open) {
      setFormError(null);
      setQrUrl(null);
      setTicketCode(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || seats.length === 0) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = viewerName.trim();
    if (cleanName.length < 2) {
      setFormError("Masukkan nama penonton minimal 2 huruf.");
      return;
    }
    setFormError(null);

    const leadSeat = seatIds[0] ?? "A1";
    const code = `CSN-${studio.brand.toUpperCase()}-${leadSeat}-${Math.floor(1000 + Math.random() * 9000)}`;
    const payload = JSON.stringify({
      code,
      film: filmTitle,
      studio: studio.studioName,
      seats: seatIds,
      showtime,
      viewer: cleanName,
      totalIdr: totalPrice,
    });

    try {
      const dataUrl = await QRCode.toDataURL(payload, {
        width: 200,
        margin: 1,
        color: { dark: "#0b0a0d", light: "#ffffff" },
      });
      setTicketCode(code);
      setQrUrl(dataUrl);
      onConfirmBooked(seatIds);
    } catch {
      setFormError("Gagal membuat QR E-Ticket. Silakan coba ulang.");
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="panel-head">
          <h3 id="booking-modal-title" style={{ margin: 0, fontSize: 18 }}>
            {ticketCode ? "E-Ticket Simulasi Siap" : "Konfirmasi Tiket Simulasi"}
          </h3>
          <button type="button" className="btn" onClick={onClose} aria-label="Tutup dialog">
            Tutup
          </button>
        </div>

        {!ticketCode ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div className="compare-col">
              <strong>
                {filmTitle} · {seats.length} Kursi ({seatIds.join(", ")})
              </strong>
              <p className="compare-line">
                {studio.studioName} · {showtime} WIB
              </p>
              <p className="compare-line" style={{ color: "var(--accent)", fontWeight: 700 }}>
                Total Simulasi: {formatIdr(totalPrice)}
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="viewer-name-input">Nama Penonton</label>
              <input
                id="viewer-name-input"
                type="text"
                className="form-input"
                placeholder="Nama kamu..."
                value={viewerName}
                onChange={(e) => setViewerName(e.target.value)}
                autoFocus
              />
            </div>

            {formError && (
              <p className="error-msg" role="alert">
                {formError}
              </p>
            )}

            <button type="submit" className="btn btn-primary" style={{ justifyContent: "center" }}>
              Terbitkan QR E-Ticket ({seats.length} Kursi)
            </button>
          </form>
        ) : (
          <div className="ticket-box">
            {qrUrl && <img src={qrUrl} alt={`QR Tiket ${ticketCode}`} className="ticket-qr" />}
            <div>
              <p className="ticket-code">{ticketCode}</p>
              <p style={{ margin: "4px 0 0", fontSize: 14, fontWeight: 600 }}>
                {viewerName.trim()} · Kursi {seatIds.join(", ")} ({studio.shortName})
              </p>
              <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--muted)" }}>
                {filmTitle} · {showtime} WIB · Tersimpan lokal di sesi browser ini.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
