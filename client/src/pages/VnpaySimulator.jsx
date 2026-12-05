// Cổng VNPay giả lập: dùng khi máy chủ chưa có mã website VNPay (VNP_TMNCODE) để demo luồng thanh toán online.
// Trang nhận đúng bộ tham số đã ký như VNPay thật. Khách chọn kết quả, máy chủ ký kết quả rồi chuyển về trang kết quả.
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useTitle } from '../lib/hooks.js';
import { vnpDate } from '../lib/vnpay.js';
import { PATHS } from '../paths.js';

const BANKS = ['NCB', 'Vietcombank', 'BIDV', 'Techcombank', 'MB Bank'];

export default function VnpaySimulator() {
  useTitle('VNPay giả lập');
  const [search] = useSearchParams();
  const params = useMemo(() => Object.fromEntries(search), [search]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const expire = vnpDate(params.vnp_ExpireDate);
  const left = expire ? Math.max(Math.floor((expire.getTime() - now) / 1000), 0) : 0;
  const code = String(params.vnp_TxnRef || '').split('-').slice(0, 3).join('-');
  const valid = params.vnp_SecureHash && params.vnp_Amount && params.vnp_TxnRef;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const finish = async (result) => {
    setBusy(result); setError('');
    try {
      const { data } = await api('/payments/vnpay/simulate', { method: 'POST', body: { params, result } });
      window.location.assign(data.url);
    } catch (e) { setError(e.message); setBusy(''); }
  };

  if (!valid) {
    return (
      <main className="vnp-page">
        <div className="vnp-card">
          <h1 className="vnp-title">Link thanh toán không hợp lệ</h1>
          <p className="muted">Hãy mở lại đơn ở trang Đơn hàng của tôi và bấm Thanh toán VNPay.</p>
          <Link className="btn" to={PATHS.orders}>Về Đơn hàng của tôi</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="vnp-page">
      <div className="vnp-card">
        <div className="vnp-sandbox">Môi trường thử nghiệm · không trừ tiền thật</div>
        <h1 className="vnp-title">Cổng thanh toán VNPay (giả lập)</h1>
        <dl className="vnp-info">
          <dt>Đơn hàng</dt><dd><b>{code}</b></dd>
          <dt>Nội dung</dt><dd>{params.vnp_OrderInfo}</dd>
          <dt>Số tiền</dt><dd className="vnp-amount">{money(Number(params.vnp_Amount) / 100)}</dd>
          <dt>Hết hạn sau</dt><dd className={left < 60 ? 'vnp-late' : ''}>{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Đã hết hạn'}</dd>
        </dl>
        <div className="field">
          <label htmlFor="vnp-bank">Ngân hàng</label>
          <select id="vnp-bank" defaultValue="NCB">{BANKS.map((b) => <option key={b}>{b}</option>)}</select>
        </div>
        <p className="hint">Chọn kết quả để thử: máy chủ ghi nhận giống như khi VNPay thật trả kết quả về.</p>
        {error && <p className="vnp-error" role="alert">{error}</p>}
        <div className="vnp-actions">
          <button type="button" className="btn btn-block" disabled={!!busy || left <= 0} onClick={() => finish('success')}>
            {busy === 'success' ? 'Đang xử lý...' : 'Thanh toán thành công'}
          </button>
          <button type="button" className="btn btn-outline btn-block" disabled={!!busy} onClick={() => finish('fail')}>
            {busy === 'fail' ? 'Đang xử lý...' : 'Huỷ thanh toán'}
          </button>
        </div>
      </div>
    </main>
  );
}
