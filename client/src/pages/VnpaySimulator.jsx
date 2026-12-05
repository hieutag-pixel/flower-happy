// Cổng VNPay giả lập: dùng khi máy chủ chưa có mã website VNPay (VNP_TMNCODE) để demo luồng thanh toán online.
// Trang nhận đúng bộ tham số đã ký như VNPay thật. Có 2 cách trả tiền giống VNPay thật:
//  - Quét mã QR (mặc định): điện thoại quét mã, mở màn hình ví "SPay" giả lập để xác nhận; trang này tự hỏi máy chủ
//    mỗi vài giây, thấy đơn đã trả thì chuyển sang trang kết quả. Không có điện thoại thì bấm "Mô phỏng quét mã".
//  - Thẻ ATM / tài khoản ngân hàng: chọn ngân hàng rồi bấm Thanh toán thành công / Huỷ như trước.
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import QrCode from '../components/QrCode.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useTitle } from '../lib/hooks.js';
import { vnpDate } from '../lib/vnpay.js';
import { PATHS } from '../paths.js';

const BANKS = ['NCB', 'Vietcombank', 'BIDV', 'Techcombank', 'MB Bank'];
const isLocal = (host) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);

export default function VnpaySimulator() {
  useTitle('VNPay giả lập');
  const [search] = useSearchParams();
  const params = useMemo(() => Object.fromEntries(search), [search]);
  const [tab, setTab] = useState('qr');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [lanIp, setLanIp] = useState('');
  const [token, setToken] = useState(''); // mã ngắn máy chủ cấp cho mã QR
  const expire = vnpDate(params.vnp_ExpireDate);
  const left = expire ? Math.max(Math.floor((expire.getTime() - now) / 1000), 0) : 0;
  const code = String(params.vnp_TxnRef || '').split('-').slice(0, 3).join('-');
  const valid = params.vnp_SecureHash && params.vnp_Amount && params.vnp_TxnRef;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Đang mở bằng localhost thì điện thoại không vào được: lấy IP mạng LAN của máy để đưa vào mã QR
  useEffect(() => {
    if (!valid || !isLocal(window.location.hostname)) return;
    api('/payments/vnpay/lan').then(({ data }) => setLanIp(data.ips[0] || '')).catch(() => {});
  }, [valid]);

  // Xin mã ngắn để mã QR thưa, dễ quét (đường dẫn đã ký quá dài làm mã QR rất dày)
  useEffect(() => {
    if (!valid) return;
    api('/payments/vnpay/qr', { method: 'POST', body: { params } }).then(({ data }) => setToken(data.token)).catch(() => {});
  }, [valid, params]);

  // Đường dẫn trong mã QR: màn hình ví SPay giả lập. Có mã ngắn thì dùng mã ngắn, chưa có thì mang cả bộ tham số
  const scanPath = token ? `${PATHS.vnpaySimulator}/quet?t=${token}` : `${PATHS.vnpaySimulator}/quet?${search.toString()}`;
  const host = isLocal(window.location.hostname) && lanIp ? `${window.location.protocol}//${lanIp}${window.location.port ? `:${window.location.port}` : ''}` : window.location.origin;
  const qrValue = `${host}${scanPath}`;

  // Hỏi máy chủ mỗi 2,5 giây: khách đã quét mã và trả tiền trên điện thoại chưa
  useEffect(() => {
    if (!valid || tab !== 'qr' || left <= 0) return undefined;
    let alive = true;
    const check = async () => {
      try {
        const { data } = await api('/payments/vnpay/status', { method: 'POST', body: { params } });
        if (alive && data.paid) window.location.assign(data.url);
      } catch { /* mạng chập chờn: lần sau hỏi lại */ }
    };
    const t = setInterval(check, 2500);
    return () => { alive = false; clearInterval(t); };
  }, [valid, tab, params, left > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async (result) => {
    setBusy(result); setError('');
    try {
      const { data } = await api('/payments/vnpay/simulate', { method: 'POST', body: { params, result } });
      window.location.assign(data.url);
    } catch (e) { setError(e.message); setBusy(''); }
  };

  // Không có điện thoại: mở màn hình ví SPay giả lập trong cửa sổ nhỏ trên chính máy này
  const simulateScan = () => {
    const w = window.open(scanPath, 'spay-gia-lap', 'width=420,height=780');
    if (!w) window.location.assign(scanPath); // trình duyệt chặn cửa sổ mới thì mở ngay tại tab này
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

  const timeLeft = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Đã hết hạn';
  return (
    <main className="vnp-page">
      <div className="vnp-card">
        <div className="vnp-sandbox">Môi trường thử nghiệm · không trừ tiền thật</div>
        <h1 className="vnp-title">Cổng thanh toán VNPay (giả lập)</h1>
        <dl className="vnp-info">
          <dt>Đơn hàng</dt><dd><b>{code}</b></dd>
          <dt>Nội dung</dt><dd>{params.vnp_OrderInfo}</dd>
          <dt>Số tiền</dt><dd className="vnp-amount">{money(Number(params.vnp_Amount) / 100)}</dd>
          <dt>Hết hạn sau</dt><dd className={left < 60 ? 'vnp-late' : ''}>{timeLeft}</dd>
        </dl>

        <div className="vnp-tabs" role="tablist" aria-label="Cách thanh toán">
          <button type="button" role="tab" aria-selected={tab === 'qr'} className={tab === 'qr' ? 'on' : ''} onClick={() => setTab('qr')}>Quét mã QR</button>
          <button type="button" role="tab" aria-selected={tab === 'atm'} className={tab === 'atm' ? 'on' : ''} onClick={() => setTab('atm')}>Thẻ ATM / Ngân hàng</button>
        </div>

        {tab === 'qr' ? (
          <div className="vnp-qr" role="tabpanel">
            <div className="vnp-qr-box">
              <div className="vnp-qr-brand">VNPAY<span>QR</span></div>
              {left > 0 ? <QrCode value={qrValue} size={210} label={`Mã QR thanh toán đơn ${code}`} /> : <div className="vnp-qr-expired">Mã QR đã hết hạn</div>}
              <div className="vnp-qr-amount">{money(Number(params.vnp_Amount) / 100)}</div>
            </div>
            <ol className="vnp-steps">
              <li>Mở ví <b>SPay</b> (giả lập) hoặc camera trên điện thoại, quét mã QR.</li>
              <li>Kiểm tra số tiền và bấm <b>Xác nhận thanh toán</b> trên điện thoại.</li>
              <li>Trang này tự chuyển sang kết quả khi thanh toán xong.</li>
            </ol>
            {left > 0 && <p className="vnp-waiting" aria-live="polite"><span className="vnp-dot" aria-hidden="true" /> Đang chờ bạn quét mã...</p>}
            {isLocal(window.location.hostname) && (
              <p className="hint">
                {lanIp
                  ? <>Điện thoại cần dùng chung wifi với máy tính. Mã QR mở địa chỉ <b>{host}</b>.</>
                  : <>Đang mở web bằng localhost nên điện thoại không vào được. Bấm nút bên dưới để thử trên máy tính.</>}
              </p>
            )}
            {error && <p className="vnp-error" role="alert">{error}</p>}
            <div className="vnp-actions">
              <button type="button" className="btn btn-block" disabled={left <= 0} onClick={simulateScan}>Mô phỏng quét mã (không cần điện thoại)</button>
              <button type="button" className="btn btn-outline btn-block" disabled={!!busy} onClick={() => finish('fail')}>
                {busy === 'fail' ? 'Đang xử lý...' : 'Huỷ thanh toán'}
              </button>
            </div>
          </div>
        ) : (
          <div role="tabpanel">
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
        )}
      </div>
    </main>
  );
}
