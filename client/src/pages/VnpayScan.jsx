// Màn hình ví "SPay" giả lập: mở ra khi quét mã QR ở cổng VNPay giả lập (trên điện thoại cùng wifi,
// hoặc cửa sổ nhỏ khi bấm "Mô phỏng quét mã"). Không cần đăng nhập: link đã được máy chủ ký,
// sửa số tiền hay mã đơn thì máy chủ từ chối.
// Bấm "Xác nhận thanh toán": máy chủ ký kết quả thành công rồi ghi nhận vào đơn ngay tại đây,
// máy tính đang mở trang mã QR tự thấy đơn đã trả và chuyển sang trang kết quả.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useTitle } from '../lib/hooks.js';
import { vnpDate } from '../lib/vnpay.js';

export default function VnpayScan() {
  useTitle('SPay - Xác nhận thanh toán');
  const [search] = useSearchParams();
  const token = search.get('t');
  const direct = useMemo(() => Object.fromEntries(search), [search]);
  const [loaded, setLoaded] = useState(null); // bộ tham số lấy theo mã ngắn trong mã QR
  const [state, setState] = useState({ step: token ? 'loading' : 'confirm' }); // loading | confirm | busy | done | cancelled | error | expired

  // Mã QR chứa mã ngắn ?t=...: hỏi máy chủ bộ tham số đã ký tương ứng
  useEffect(() => {
    if (!token) return;
    api(`/payments/vnpay/qr/${encodeURIComponent(token)}`)
      .then(({ data }) => { setLoaded(data.params); setState({ step: 'confirm' }); })
      .catch((e) => setState({ step: 'expired', message: e.message }));
  }, [token]);
  const params = token ? (loaded || {}) : direct;
  const code = String(params.vnp_TxnRef || '').split('-').slice(0, 3).join('-');
  const amount = Number(params.vnp_Amount) / 100;
  const expire = vnpDate(params.vnp_ExpireDate);
  const valid = params.vnp_SecureHash && params.vnp_Amount && params.vnp_TxnRef;

  // Gửi kết quả cho máy chủ ký, rồi ghi nhận luôn (điện thoại không mở được trang kết quả "localhost" của máy tính)
  const pay = async (result) => {
    setState({ step: 'busy', result });
    try {
      const { data } = await api('/payments/vnpay/simulate', { method: 'POST', body: { params, result, method: 'qr' } });
      const query = data.url.slice(data.url.indexOf('?'));
      const { data: r } = await api(`/payments/vnpay/return${query}`);
      if (!r.ok) { setState({ step: 'cancelled' }); return; }
      setState({ step: 'done', transactionNo: r.transactionNo });
      // Mở bằng nút "Mô phỏng quét mã" trong cửa sổ nhỏ: tự đóng, trang mã QR bên dưới tự chuyển sang kết quả.
      // Mở ngay tại tab đang dùng (trình duyệt chặn cửa sổ mới) trên cùng máy: tự sang trang kết quả.
      // Trên điện thoại thì ở lại màn hình này, trang trên máy tính tự chuyển.
      if (window.opener) setTimeout(() => window.close(), 2500);
      else if (new URL(data.url).origin === window.location.origin) setTimeout(() => window.location.assign(data.url), 1500);
    } catch (e) { setState({ step: 'error', message: e.message }); }
  };

  return (
    <main className="spay-page">
      <div className="spay-phone">
        <header className="spay-head">
          <span className="spay-logo" aria-hidden="true">S</span>
          <div><b>SPay</b><small>Ví điện tử giả lập · không trừ tiền thật</small></div>
        </header>

        {state.step === 'loading' ? (
          <div className="spay-body"><p>Đang đọc mã QR...</p></div>
        ) : state.step === 'expired' || !valid ? (
          <div className="spay-body">
            <h1>Mã QR không dùng được</h1>
            <p className="muted">{state.message || 'Hãy quét lại mã QR trên trang thanh toán.'}</p>
          </div>
        ) : state.step === 'done' ? (
          <div className="spay-body spay-result">
            <div className="spay-icon ok" aria-hidden="true">✓</div>
            <h1>Thanh toán thành công</h1>
            <p className="spay-big">{money(amount)}</p>
            <p>Đơn <b>{code}</b> · Mã giao dịch {state.transactionNo}</p>
            <p className="muted">Quay lại máy tính, trang thanh toán sẽ tự chuyển sang kết quả.</p>
          </div>
        ) : state.step === 'cancelled' ? (
          <div className="spay-body spay-result">
            <div className="spay-icon fail" aria-hidden="true">✕</div>
            <h1>Đã huỷ thanh toán</h1>
            <p className="muted">Đơn {code} vẫn được giữ. Bạn có thể thanh toán lại ở trang Đơn hàng của tôi.</p>
          </div>
        ) : (
          <div className="spay-body">
            <p className="spay-label">Thanh toán cho</p>
            <h1 className="spay-merchant">Flowers Happy</h1>
            <p className="spay-big">{money(amount)}</p>
            <dl className="spay-info">
              <dt>Đơn hàng</dt><dd>{code}</dd>
              <dt>Nội dung</dt><dd>{params.vnp_OrderInfo}</dd>
              <dt>Nguồn tiền</dt><dd>Ví SPay · số dư giả lập</dd>
              {expire && <><dt>Hạn thanh toán</dt><dd>{expire.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</dd></>}
            </dl>
            {state.step === 'error' && <p className="vnp-error" role="alert">{state.message}</p>}
            <div className="spay-actions">
              <button type="button" className="btn btn-block spay-ok" disabled={state.step === 'busy'} onClick={() => pay('success')}>
                {state.step === 'busy' && state.result === 'success' ? 'Đang thanh toán...' : 'Xác nhận thanh toán'}
              </button>
              <button type="button" className="btn btn-outline btn-block" disabled={state.step === 'busy'} onClick={() => pay('fail')}>Huỷ</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
