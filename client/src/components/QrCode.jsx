// Vẽ mã QR dạng SVG (sắc nét ở mọi cỡ, in được). Dùng bộ tạo mã ở lib/qr.js, không cần thư viện ngoài.
import { useMemo } from 'react';
import { qrMatrix } from '../lib/qr.js';

export default function QrCode({ value, size = 220, label = 'Mã QR' }) {
  const path = useMemo(() => {
    const m = qrMatrix(value);
    let d = '';
    m.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return { d, n: m.length + 8 }; // chừa 4 ô trắng mỗi bên để máy quét nhận được
  }, [value]);
  return (
    <svg className="qr-code" width={size} height={size} viewBox={`0 0 ${path.n} ${path.n}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={path.n} height={path.n} fill="#fff" />
      <path d={path.d} fill="#000" />
    </svg>
  );
}
