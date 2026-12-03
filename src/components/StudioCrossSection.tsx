import { type CinemaStudioSpec } from "../data/studios";

interface StudioCrossSectionProps {
  studio: CinemaStudioSpec;
  activeRowIndex?: number;
}

/**
 * Architectural side-elevation cross section showing physical screen height,
 * tiered stadium risers, and sightline vectors from Row A, Sweet Spot, and Back Row.
 */
export function StudioCrossSection({ studio, activeRowIndex }: StudioCrossSectionProps) {
  const totalDepth = studio.firstRowDistM + studio.rows * studio.rowPitchM + 2.2;
  const maxHeight = Math.max(10.5, studio.screenBottomY + studio.screenHeightM + 1.8);

  const svgW = 540;
  const svgH = 310;
  const padL = 36;
  const padR = 26;
  const padT = 36;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (zM: number) => padL + (zM / totalDepth) * plotW;
  const toY = (yM: number) => svgH - padB - (yM / maxHeight) * plotH;

  const screenX = toX(0.4);
  const screenTopY = toY(studio.screenBottomY + studio.screenHeightM);
  const screenBotY = toY(studio.screenBottomY);
  const screenMidY = toY(studio.screenBottomY + studio.screenHeightM / 2);

  const highlightRow = activeRowIndex ?? Math.floor(studio.rows * 0.72);
  const hlZ = studio.firstRowDistM + highlightRow * studio.rowPitchM;
  const hlEyeY = highlightRow * studio.rowRiseM + 1.12;

  return (
    <div className="blueprint-card" data-ui>
      <div className="blueprint-top">
        <span className="blueprint-title">{studio.studioName}</span>
        <span className="blueprint-dim">
          {studio.screenWidthM.toFixed(1)}m x {studio.screenHeightM.toFixed(1)}m ·{" "}
          {studio.screenCurveRadiusM > 0 ? `Lengkung R${studio.screenCurveRadiusM}m` : "Layar Datar"}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="blueprint-svg"
        role="img"
        aria-label={`Potongan samping arsitektur ${studio.studioName} menunjukkan tinggi layar dan kemiringan tribun`}
      >
        {/* Auditorium shell */}
        <rect x={padL} y={padT} width={plotW} height={plotH} rx={10} fill="#0b0b0f" />

        {/* Screen vertical plane */}
        <rect
          x={screenX - 3}
          y={screenTopY}
          width={6}
          height={Math.max(12, screenBotY - screenTopY)}
          rx={3}
          fill="#f5c45e"
        />

        {/* Sightline cone from highlighted row to top & bottom of screen */}
        <polygon
          points={`${toX(hlZ)},${toY(hlEyeY)} ${screenX + 3},${screenTopY} ${screenX + 3},${screenBotY}`}
          fill="rgba(245, 196, 94, 0.14)"
        />
        <line
          x1={toX(hlZ)}
          y1={toY(hlEyeY)}
          x2={screenX + 3}
          y2={screenMidY}
          stroke="#f5c45e"
          strokeWidth="1.75"
          strokeDasharray="5 4"
        />

        {/* Stepped risers and seat profiles */}
        {Array.from({ length: studio.rows }).map((_, r) => {
          const z = studio.firstRowDistM + r * studio.rowPitchM;
          const y = r * studio.rowRiseM;
          const x0 = toX(z - studio.rowPitchM * 0.45);
          const x1 = toX(z + studio.rowPitchM * 0.55);
          const yTop = toY(y);
          const yFloor = toY(0);
          const isHl = r === highlightRow;

          return (
            <g key={r}>
              <rect
                x={x0}
                y={yTop}
                width={Math.max(4, x1 - x0 + 1)}
                height={Math.max(2, yFloor - yTop)}
                fill="#221e2b"
              />
              <rect
                x={toX(z) - 4}
                y={toY(y + 1.02)}
                width={8}
                height={toY(y) - toY(y + 1.02)}
                rx={3}
                fill={isHl ? "#f5c45e" : "#8f151b"}
              />
            </g>
          );
        })}

        {/* Axis annotations */}
        <text x={screenX} y={padT - 10} fill="#f5c45e" fontSize="11" fontWeight="600">
          LAYAR {studio.screenHeightM.toFixed(1)}M
        </text>
        <text x={toX(studio.firstRowDistM)} y={svgH - 14} fill="#98989f" fontSize="11" textAnchor="middle">
          Baris A ({studio.firstRowDistM}m)
        </text>
        <text
          x={toX(studio.firstRowDistM + (studio.rows - 1) * studio.rowPitchM)}
          y={svgH - 14}
          fill="#98989f"
          fontSize="11"
          textAnchor="end"
        >
          Baris {String.fromCharCode(65 + studio.rows - 1)} (+
          {((studio.rows - 1) * studio.rowRiseM).toFixed(1)}m)
        </text>
        <text x={toX(hlZ)} y={toY(hlEyeY) - 10} fill="#f5c45e" fontSize="11" fontWeight="700" textAnchor="middle">
          Baris {String.fromCharCode(65 + highlightRow)}
        </text>
      </svg>

      <div className="blueprint-foot">
        <span>Kapasitas: {studio.rows * studio.cols} kursi</span>
        <span>Naik tribun: {(studio.rowRiseM * 100).toFixed(0)} cm/baris</span>
        <span>Jarak depan: {studio.firstRowDistM} m</span>
      </div>
    </div>
  );
}
