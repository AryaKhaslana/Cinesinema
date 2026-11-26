import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { type CinemaStudioSpec, type ComputedSeat, formatIdr } from "../data/studios";

interface BookingModalProps {
  open: boolean;
  studio: CinemaStudioSpec;
  branchName: string;
  seats: ComputedSeat[];
  showtime: string;
  filmTitle: string;
  onClose: () => void;
  onConfirmBooked: (seatIds: string[]) => void;
}

async function downloadTicketPng(params: {
  ticketCode: string;
  filmTitle: string;
  studioName: string;
  branchName: string;
  seatIds: string[];
  showtime: string;
  viewerName: string;
  totalPrice: number;
  qrUrl: string;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1040;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Obsidian ticket base
  ctx.fillStyle = "#0b0a0d";
  ctx.fillRect(0, 0, 720, 1040);

  // Brass top cinema bar
  ctx.fillStyle = "#e5a93c";
  ctx.fillRect(0, 0, 720, 96);
  ctx.fillStyle = "#0b0a0d";
  ctx.font = "900 36px sans-serif";
  ctx.fillText("CINESINEMA", 40, 62);
  ctx.font = "700 20px sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("E-TICKET SIMULASI", 680, 58);

  // Film & studio block
  ctx.textAlign = "left";
  ctx.fillStyle = "#f3f1ec";
  ctx.font = "900 38px sans-serif";
  ctx.fillText(params.filmTitle.slice(0, 26), 40, 174);

  ctx.fillStyle = "#e5a93c";
  ctx.font = "700 22px sans-serif";
  ctx.fillText(params.branchName, 40, 214);

  ctx.fillStyle = "#b5b0be";
  ctx.font = "600 20px sans-serif";
  ctx.fillText(params.studioName, 40, 246);

  // Key details grid
  const drawDetail = (label: string, val: string, x: number, y: number) => {
    ctx.fillStyle = "#b5b0be";
    ctx.font = "600 17px sans-serif";
    ctx.fillText(label, x, y);
    ctx.fillStyle = "#f3f1ec";
    ctx.font = "900 30px sans-serif";
    ctx.fillText(val, x, y + 36);
  };

  drawDetail("KURSI", params.seatIds.join(", "), 40, 314);
  drawDetail("JAM TAYANG", `${params.showtime} WIB`, 420, 314);
  drawDetail("PENONTON", params.viewerName.slice(0, 18), 40, 412);
  drawDetail("TOTAL SIMULASI", formatIdr(params.totalPrice), 420, 412);

  // Perforated tear line
  ctx.strokeStyle = "#4a4357";
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(36, 512);
  ctx.lineTo(684, 512);
  ctx.stroke();
  ctx.setLineDash([]);

  // QR card background + image
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(190, 560, 340, 340);

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 206, 576, 308, 308);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = params.qrUrl;
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#e5a93c";
  ctx.font = "900 24px sans-serif";
  ctx.fillText(params.ticketCode, 360, 950);

  ctx.fillStyle = "#b5b0be";
  ctx.font = "500 16px sans-serif";
  ctx.fillText("cinesinema.vercel.app  |  Simulasi Pratinjau 3D Seat POV", 360, 992);

  const link = document.createElement("a");
  link.download = `cinesinema-${params.ticketCode.toLowerCase()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function BookingModal({
  open,
  studio,
  branchName,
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
  const [downloadingPng, setDownloadingPng] = useState(false);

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
      setDownloadingPng(false);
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
      mall: branchName,
      studio: studio.studioName,
      seats: seatIds,
      showtime,
      viewer: cleanName,
      totalIdr: totalPrice,
    });

    try {
      const dataUrl = await QRCode.toDataURL(payload, {
        width: 240,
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

  const handleDownload = async () => {
    if (!ticketCode || !qrUrl) return;
    setDownloadingPng(true);
    try {
      await downloadTicketPng({
        ticketCode,
        filmTitle,
        studioName: studio.studioName,
        branchName,
        seatIds,
        showtime,
        viewerName: viewerName.trim(),
        totalPrice,
        qrUrl,
      });
    } finally {
      setDownloadingPng(false);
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
                {branchName} · {showtime} WIB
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
                {branchName} · {showtime} WIB · Tersimpan di browser ini.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
              disabled={downloadingPng}
              onClick={() => void handleDownload()}
            >
              {downloadingPng ? "Menyiapkan PNG..." : "Unduh E-Ticket PNG"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
