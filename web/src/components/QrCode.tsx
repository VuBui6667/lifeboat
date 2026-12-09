import encodeQR from "qr";
import { useMemo } from "react";

/** A QR code drawn as one SVG path, in the ink colour, with the quiet zone the spec asks for. */
export function QrCode({ value, size = 168, label }: { value: string; size?: number; label: string }) {
  const { d, n } = useMemo(() => {
    const grid = encodeQR(value, "raw", { ecc: "medium", border: 4 });
    let path = "";
    grid.forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) path += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { d: path, n: grid.length };
  }, [value]);

  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect className="qr-bg" width={n} height={n} />
      <path className="qr-on" d={d} />
    </svg>
  );
}
