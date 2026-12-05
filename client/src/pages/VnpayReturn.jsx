// Trang kết quả sau khi thanh toán VNPay (thật hoặc giả lập). VNPay chuyển về đây kèm kết quả đã ký;
// trang gửi nguyên kết quả cho máy chủ kiểm tra chữ ký, số tiền rồi ghi nhận vào đơn.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { fmtDateTime, money } from '../lib/format.js';
import { useTitle } from '../lib/hooks.js';
import { vnpDate } from '../lib/vnpay.js';
import { PATHS } from '../paths.js';

export default function VnpayReturn() {
  useTitle('Kết quả thanh toán');
  const { search } = useLocation();
  // Mở thẳng trang này (không đi từ VNPay về) thì không có kết quả nào để kiểm tra
  const hasResult = new URLSearchParams(search).has('vnp_TxnRef');
  const [state, setState] = useState(hasResult ? { loading: true } : { empty: true });

  useEffect(() => {
    if (!hasResult) { setState({ empty: true }); return undefined; }
    let alive = true;
    api(`/payments/vnpay/return${search}`)
      .then(({ data }) => alive && setState({ data }))
      .catch((e) => alive && setState({ error: e.message }));
    return () => { alive = false; };
  }, [search, hasResult]);

  const { loading, data, error, empty } = state;
  const ordersLink = data ? `${PATHS.orders}${data.type === 'custom' ? '?type=custom' : ''}` : PATHS.orders;

  return (
    <main className="container" style={{ padding: '40px 0 64px' }}>
      <div className="panel pay-result" aria-live="polite">
        {loading && <p>Đang kiểm tra kết quả thanh toán...</p>}
        {empty && (
          <>
            <div className="pay-icon fail" aria-hidden="true">?</div>
            <h1 className="page-title">Chưa có thông tin thanh toán</h1>
            <p>Trang này chỉ hiện kết quả khi bạn thanh toán xong ở VNPay. Bạn xem tình trạng thanh toán của đơn ở trang Đơn hàng của tôi.</p>
            <Link className="btn" to={PATHS.orders}>Về Đơn hàng của tôi</Link>
          </>
        )}
        {error && (
          <>
            <div className="pay-icon fail" aria-hidden="true">!</div>
            <h1 className="page-title">Không xác nhận được thanh toán</h1>
            <p>{error}</p>
            <Link className="btn" to={PATHS.orders}>Về Đơn hàng của tôi</Link>
          </>
        )}
        {data && (
          <>
            <div className={`pay-icon ${data.ok ? 'ok' : 'fail'}`} aria-hidden="true">{data.ok ? '✓' : '✕'}</div>
            <h1 className="page-title">{data.ok ? 'Thanh toán thành công' : 'Thanh toán chưa thành công'}</h1>
            <p>{data.ok ? `Đơn ${data.code} đã được thanh toán. Cửa hàng sẽ liên hệ xác nhận sớm.` : `${data.message}. Đơn ${data.code} vẫn được giữ, bạn có thể thanh toán lại hoặc huỷ đơn ở trang Đơn hàng của tôi.`}</p>
            <dl className="vnp-info">
              <dt>Mã đơn</dt><dd><b>{data.code}</b></dd>
              <dt>Số tiền</dt><dd>{money(data.amount)}</dd>
              {data.ok && <><dt>Mã giao dịch VNPay</dt><dd>{data.transactionNo}</dd></>}
              {data.ok && data.bankCode && <><dt>Ngân hàng</dt><dd>{data.bankCode}</dd></>}
              {data.payDate && <><dt>Thời gian</dt><dd>{fmtDateTime(vnpDate(data.payDate))}</dd></>}
            </dl>
            {data.simulated && <p className="hint">Thanh toán qua VNPay giả lập, không trừ tiền thật.</p>}
            <Link className="btn" to={ordersLink}>{data.ok ? 'Xem đơn hàng' : 'Về đơn hàng để thanh toán lại'}</Link>
          </>
        )}
      </div>
    </main>
  );
}
