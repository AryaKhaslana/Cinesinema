import { type CinemaStudioSpec, type ComputedSeat, seatPersonaLabel } from "../data/studios";

export async function exportStoryCardPng(params: {
  povSnapshotDataUrl: string;
  studio: CinemaStudioSpec;
  branchName?: string;
  seat: ComputedSeat;
  filmTitle?: string;
}): Promise<void> {
  const { povSnapshotDataUrl, studio, branchName, seat, filmTitle } = params;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Matte obsidian poster ground (matches Cinesinema brutalist palette)
  ctx.fillStyle = "#0b0a0d";
  ctx.fillRect(0, 0, 1080, 1920);

  // Top XXI brass accent strip
  ctx.fillStyle = "#e5a93c";
  ctx.fillRect(0, 0, 1080, 140);

  ctx.fillStyle = "#0b0a0d";
  ctx.font = "900 54px 'Red Hat Display', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("CINESINEMA", 64, 90);

  ctx.font = "800 28px 'Red Hat Text', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("3D SEAT POV CHECK", 1016, 86);

  // Brutalist oversized seat headline + persona badge
  ctx.textAlign = "left";
  ctx.fillStyle = "#f3f1ec";
  ctx.font = "900 132px 'Red Hat Display', sans-serif";
  ctx.fillText(`KURSI ${seat.id}`, 64, 310);

  const persona = seatPersonaLabel(seat, studio).toUpperCase();
  ctx.fillStyle = "#d93829";
  ctx.fillRect(64, 350, Math.min(952, persona.length * 26 + 56), 62);
  ctx.fillStyle = "#f3f1ec";
  ctx.font = "900 32px 'Red Hat Display', sans-serif";
  ctx.fillText(persona, 92, 392);

  // Studio & location meta
  ctx.fillStyle = "#e5a93c";
  ctx.font = "800 34px 'Red Hat Display', sans-serif";
  ctx.fillText(studio.studioName.toUpperCase(), 64, 480);

  ctx.fillStyle = "#b5b0be";
  ctx.font = "600 28px 'Red Hat Text', sans-serif";
  const locText = branchName || studio.sampleLocations;
  ctx.fillText(locText.slice(0, 48), 64, 524);
  if (filmTitle) {
    ctx.fillText(`FILM SIMULASI: ${filmTitle.toUpperCase()}`, 64, 566);
  }

  // Live 3D WebGL POV snapshot framed sharply in center (620px tall)
  const snapX = 64;
  const snapY = 612;
  const snapW = 952;
  const snapH = 620;

  ctx.fillStyle = "#151319";
  ctx.fillRect(snapX, snapY, snapW, snapH);

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      // Center-crop image into 952x620 slot cleanly without distortion
      const imgRatio = img.width / Math.max(1, img.height);
      const boxRatio = snapW / snapH;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (imgRatio > boxRatio) {
        sw = img.height * boxRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / boxRatio;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, snapX, snapY, snapW, snapH);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = povSnapshotDataUrl;
  });

  // Sharp brass frame & overlay caption tag on snapshot bottom-left
  ctx.strokeStyle = "#e5a93c";
  ctx.lineWidth = 6;
  ctx.strokeRect(snapX, snapY, snapW, snapH);

  ctx.fillStyle = "#e5a93c";
  ctx.fillRect(snapX, snapY + snapH - 64, 390, 64);
  ctx.fillStyle = "#0b0a0d";
  ctx.font = "900 26px 'Red Hat Display', sans-serif";
  ctx.fillText(`PANDANGAN MATA · ${seat.eyeY.toFixed(2)}M`, snapX + 24, snapY + snapH - 22);

  // Three giant brutalist stat blocks below snapshot
  const cardY = 1280;
  const cardW = 304;
  const cardH = 260;
  const gap = 20;

  const stats = [
    {
      label: "JARAK LAYAR",
      val: `${seat.distanceM}M`,
      sub: `Layar ${studio.screenWidthM.toFixed(1)}m`,
      bg: "#f3f1ec",
      ink: "#0b0a0d",
    },
    {
      label: "DONGAK LEHER",
      val: `${seat.neckTiltDeg > 0 ? `+${seat.neckTiltDeg}` : seat.neckTiltDeg}°`,
      sub: seat.neckTiltDeg >= 19 ? "Agak Mendongak" : "Nyaman Leher",
      bg: "#151319",
      ink: "#f3f1ec",
    },
    {
      label: "SKOR KURSI",
      val: `${seat.comfortScore}`,
      sub: "Dari 100 Poin",
      bg: "#e5a93c",
      ink: "#0b0a0d",
    },
  ];

  stats.forEach((item, idx) => {
    const x = 64 + idx * (cardW + gap);
    ctx.fillStyle = item.bg;
    ctx.fillRect(x, cardY, cardW, cardH);

    ctx.fillStyle = item.ink;
    ctx.font = "800 22px 'Red Hat Display', sans-serif";
    ctx.fillText(item.label, x + 24, cardY + 52);

    ctx.font = "900 76px 'Red Hat Display', sans-serif";
    ctx.fillText(item.val, x + 24, cardY + 158);

    ctx.font = "600 22px 'Red Hat Text', sans-serif";
    ctx.fillText(item.sub, x + 24, cardY + 216);
  });

  // Footer band with site link for WhatsApp Status viewers
  ctx.fillStyle = "#151319";
  ctx.fillRect(64, 1610, 952, 210);

  ctx.fillStyle = "#f3f1ec";
  ctx.font = "900 54px 'Red Hat Display', sans-serif";
  ctx.fillText("CEK KURSI BIOSKOPMU", 96, 1696);

  ctx.fillStyle = "#e5a93c";
  ctx.font = "800 32px 'Red Hat Text', sans-serif";
  ctx.fillText("cinesinema.vercel.app  ·  XXI / CGV / CINEPOLIS", 96, 1762);

  const link = document.createElement("a");
  link.download = `cinesinema-story-${studio.id}-${seat.id.toLowerCase()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
