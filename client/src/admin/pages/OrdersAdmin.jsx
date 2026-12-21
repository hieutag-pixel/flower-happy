// Quản lý 2 loại đơn: Đơn hàng chính và Đơn theo yêu cầu. Lọc theo trạng thái / thanh toán, tìm kiếm,
// sắp xếp "đặt trước xử lý trước". Đơn "Chờ xác nhận" được tô nổi bật. Cập nhật trạng thái theo luồng.
import { useCallback, useEffect, useState } from 'react';
import Pagination from '../../components/Pagination.jsx';
import { StemChanges, VnpayPaid } from '../../components/OrderBits.jsx';
import { CUSTOM_STATUS, ORDER_STATUS, PAYMENT, customFlowersText, fmtDate, fmtDateTime, money, payState } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { confirmDialog } from '../../lib/dialog.js';
import { useMenuCounts } from '../AdminLayout.jsx';
import { adminApi } from '../adminAuth.js';
import { Check, Modal, usePageReady } from '../ui.jsx';

const NEXT = { pending: ['confirmed', 'cancelled'], confirmed: ['shipping', 'cancelled'], shipping: ['completed', 'cancelled'], completed: [], cancelled: [] };
const NEXT_CUSTOM = { pending: ['confirmed', 'cancelled'], confirmed: ['making', 'cancelled'], making: ['shipping', 'cancelled'], shipping: ['completed', 'cancelled'], completed: [], cancelled: [] };

// Chọn trạng thái kế tiếp; chỉ hiện ô "Lý do huỷ" khi chọn "Đã huỷ".
// Có current (đơn theo yêu cầu): ô tên "Trạng thái", lựa chọn đầu là trạng thái hiện tại của đơn (giá trị rỗng = không đổi)
function NextStatus({ next, labels, current }) {
  const [value, setValue] = useState('');
  if (!next.length) return null;
  return (
    <div className="row">
      <div className="field">
        <label htmlFor="md-status">{current ? 'Trạng thái' : 'Chuyển trạng thái'}</label>
        <select id="md-status" name="status" value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">{current ? labels[current] : '-- Giữ nguyên --'}</option>
          {next.map((s) => <option key={s} value={s}>{labels[s]}</option>)}
        </select>
      </div>
      {value === 'cancelled' && (
        <div className="field"><label htmlFor="md-reason">Lý do huỷ</label><input id="md-reason" name="cancelReason" placeholder="Bỏ trống: Cửa hàng huỷ" autoFocus /></div>
      )}
    </div>
  );
}

// Đơn đã thanh toán rồi bị huỷ: cửa hàng cần hoàn tiền cho khách, đánh dấu khi đã hoàn
function RefundBox({ o }) {
  if (o.status !== 'cancelled' || o.paymentStatus !== 'paid') return null;
  return (
    <div className="field">
      <p><b>Thanh toán:</b> {PAYMENT[o.paymentMethod]} – khách đã trả {money(o.total)}, đơn đã huỷ.{' '}
        {o.refundStatus === 'done'
          ? <span className="status completed">Đã hoàn tiền{o.refundedAt ? ` lúc ${fmtDateTime(o.refundedAt)}` : ''}</span>
          : <span className="status pending">Chờ hoàn tiền</span>}
      </p>
      <input type="hidden" name="refundField" value="1" />
      <Check name="refunded" label="Đã hoàn tiền cho khách" defaultChecked={o.refundStatus === 'done'} />
    </div>
  );
}
const needsRefundForm = (o) => o.status === 'cancelled' && o.paymentStatus === 'paid';

function People({ o, custom }) {
  return (
    <p>
      <b>Khách:</b> {o.user?.fullName || ''} ({o.user?.email || ''})<br />
      <b>Người nhận:</b> {o.receiverName} – {o.receiverPhone}<br /><b>Địa chỉ:</b> {o.shippingAddress}<br />
      <b>Giao:</b> {fmtDate(o.deliveryDate)} {o.deliveryTimeSlot}<br />
      {custom && o.colorTone && <><b>Màu hoa:</b> {o.colorTone}<br /></>}
      {custom && o.note && <><b>Mô tả của khách:</b> {o.note}<br /></>}
      {o.cardMessage && <><b>Lời nhắn thiệp:</b> “{o.cardMessage}”<br /></>}
      {!custom && o.note && <><b>Ghi chú:</b> {o.note}<br /></>}
      {o.cancelReason && <><b>Lý do huỷ:</b> {o.cancelReason}<br /></>}
    </p>
  );
}

function ShopDetail({ o }) {
  return (
    <>
      <p><span className={`status ${o.status}`}>{ORDER_STATUS[o.status]}</span> • Đặt lúc {fmtDateTime(o.createdAt)}</p>
      <People o={o} />
      <table className="table"><tbody>
        {o.items.map((i, k) => (
          <tr key={k}>
            <td><img src={i.thumbnail} alt="" /></td><td>{i.name}<StemChanges item={i} /></td>
            <td style={{ whiteSpace: 'nowrap' }}>{money(i.price + i.adjustAmount)} × {i.quantity}</td>
            <td style={{ whiteSpace: 'nowrap' }}>{money((i.price + i.adjustAmount) * i.quantity)}</td>
          </tr>
        ))}
      </tbody></table>
      <p style={{ textAlign: 'right' }}>
        Tạm tính {money(o.subTotal)} + Ship {money(o.shippingFee)} − Giảm {money(o.discountAmount)} {o.discountCode ? `(${o.discountCode})` : ''}
        <br /><b className="price">Tổng: {money(o.total)}</b>
      </p>
      <NextStatus next={NEXT[o.status]} labels={ORDER_STATUS} />
      <VnpayPaid o={o} />
      <PaymentBox o={o} />
    </>
  );
}

// Trạng thái thanh toán trong hộp thoại đơn:
// - Hoàn thành: luôn "Đã thanh toán" (COD thu tiền khi giao).
// - COD: chưa có ô tick, tự thành "Đã thanh toán" khi chuyển đơn sang Hoàn thành.
// - Chuyển khoản: admin tick "Đã thanh toán" khi đã nhận được tiền.
// - VNPay: cổng thanh toán tự báo, admin không tick tay.
function PaymentBox({ o }) {
  if (o.status === 'cancelled') return <RefundBox o={o} />;
  const paid = o.paymentStatus === 'paid';
  const badge = <span className={`status ${paid ? 'completed' : 'pending'}`}>{paid ? 'Đã thanh toán' : 'Chưa thanh toán'}</span>;
  if (o.status === 'completed') return <p><b>Thanh toán:</b> {PAYMENT[o.paymentMethod]} – {badge}</p>;
  if (o.paymentMethod === 'BANKING') {
    return (
      <>
        <input type="hidden" name="paidField" value="1" />
        <Check name="paid" label="Đã nhận tiền chuyển khoản (Đã thanh toán)" defaultChecked={paid} />
      </>
    );
  }
  const note = o.paymentMethod === 'VNPAY'
    ? (paid ? 'Khách đã thanh toán qua VNPay.' : 'Đang chờ khách thanh toán qua VNPay.')
    : 'Thu tiền khi giao, tự chuyển sang Đã thanh toán khi đơn Hoàn thành.';
  return <p><b>Thanh toán:</b> {PAYMENT[o.paymentMethod]} – {badge} <span className="muted">{note}</span></p>;
}

function CustomDetail({ o }) {
  const closed = ['completed', 'cancelled'].includes(o.status);
  return (
    <>
      <p><span className={`status ${o.status}`}>{CUSTOM_STATUS[o.status]}</span> • Đặt lúc {fmtDateTime(o.createdAt)}</p>
      <People o={o} custom />
      <table className="table custom-lines"><tbody>
        <tr><td><b>Kiểu dáng: {o.styleName}</b></td><td></td><td style={{ textAlign: 'right' }}>{money(o.stylePrice)}</td></tr>
        {o.flowers.map((f, k) => (
          <tr key={k}>
            <td>{f.flowerName}{f.color && <> <small className="muted">({f.color})</small></>}</td>
            <td style={{ whiteSpace: 'nowrap' }}>{f.stems} cành × {money(f.pricePerStem)}</td>
            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(f.stems * f.pricePerStem)}</td>
          </tr>
        ))}
      </tbody></table>
      <p style={{ textAlign: 'right' }}>Kiểu dáng {money(o.stylePrice)} + Hoa {money(o.flowerTotal)} + Ship {money(o.shippingFee)}<br /><b className="price">Tổng: {money(o.total)}</b></p>
      <NextStatus next={NEXT_CUSTOM[o.status]} labels={CUSTOM_STATUS} current={o.status} />
      {closed
        ? (o.adminNote && <p><b>Lời nhắn cho khách:</b> {o.adminNote}</p>)
        : (
          <div className="field">
            <label htmlFor="md-note">Lời nhắn cho khách (hiện ở Đơn hàng của tôi)</label>
            <input id="md-note" name="adminNote" maxLength={500} defaultValue={o.adminNote || ''} placeholder="Ví dụ: hết hồng tím, cửa hàng thay bằng hồng phấn" />
          </div>
        )}
      <VnpayPaid o={o} />
      <PaymentBox o={o} />
    </>
  );
}

export default function OrdersAdmin({ custom = false }) {
  const labels = custom ? CUSTOM_STATUS : ORDER_STATUS;
  const endpoint = custom ? '/custom-orders' : '/orders';
  const { refresh: refreshCounts } = useMenuCounts();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ status: '', paymentStatus: '', sort: 'asc', q: '', page: 1 });
  const [res, setRes] = useState(null);
  const [modal, setModal] = useState(null);
  usePageReady(res !== null);

  const load = useCallback(async (f) => {
    const p = new URLSearchParams({ page: f.page, q: f.q, status: f.status, paymentStatus: f.paymentStatus, sort: f.sort });
    try { setRes(await adminApi(`${endpoint}?${p}`)); }
    catch (e) { toast(e.message, 'err'); setRes((r) => r || { data: [], pagination: null }); }
  }, [endpoint]);
  useEffect(() => { load(filters); }, [filters, load]);

  // Đổi bộ lọc nào cũng lấy luôn từ khoá đang gõ, như bản cũ
  const setF = (changes) => setFilters((f) => ({ ...f, page: 1, q, ...changes }));

  const openDetail = async (id) => {
    try {
      const { data: o } = await adminApi(`${endpoint}/${id}`);
      // Đơn xong hẳn thì không còn gì để cập nhật; riêng đơn đã trả tiền rồi bị huỷ vẫn mở để đánh dấu hoàn tiền
      const closed = ['completed', 'cancelled'].includes(o.status) && !needsRefundForm(o);
      setModal({
        title: custom ? `Đơn theo yêu cầu ${o.code}` : `Đơn ${o.code}`,
        body: custom ? <CustomDetail key={o._id + o.updatedAt} o={o} /> : <ShopDetail key={o._id + o.updatedAt} o={o} />,
        submitText: 'Cập nhật',
        // Đơn đã hoàn thành: giao xong là đã thu tiền nên không còn gì để cập nhật
        onSubmit: closed ? null : async (f) => {
          // Chỉ đơn chuyển khoản mới có ô "Đã thanh toán" (paidField); COD và VNPay không gửi trạng thái thanh toán
          const body = f.get('refundField')
            ? { refundStatus: f.get('refunded') ? 'done' : 'pending' }
            : f.get('paidField') ? { paymentStatus: f.get('paid') ? 'paid' : 'unpaid' } : {};
          if (custom && f.has('adminNote')) body.adminNote = f.get('adminNote') || '';
          if (f.get('status')) { body.status = f.get('status'); body.cancelReason = f.get('cancelReason'); }
          // Huỷ đơn không khôi phục được: hỏi lại trước khi gửi
          if (body.status === 'cancelled') {
            const paid = o.paymentStatus === 'paid' || (f.get('paidField') && f.get('paid')) ? ' Khách đã thanh toán nên đơn sẽ chuyển sang chờ hoàn tiền.' : '';
            const ok = await confirmDialog({ title: `Huỷ đơn ${o.code}`, message: `Huỷ đơn này? Hàng được cộng lại vào kho, không chuyển lại trạng thái được.${paid}`, okText: 'Huỷ đơn', cancelText: 'Không huỷ', danger: true });
            if (!ok) throw new Error('Chưa huỷ đơn');
          }
          await adminApi(`${endpoint}/${id}/status`, { method: 'PUT', body });
          toast(custom ? 'Đã cập nhật đơn' : 'Đã cập nhật đơn hàng');
          load(filters);
          refreshCounts();
        },
      });
    } catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <div className="bar">
        <input className="grow" placeholder={custom ? 'Tìm mã đơn YC, tên, SĐT người nhận' : 'Tìm mã đơn, tên, SĐT người nhận'} aria-label="Tìm đơn" value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setF({ q })} />
        <select aria-label="Trạng thái" value={filters.status} onChange={(e) => setF({ status: e.target.value })}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Thanh toán" value={filters.paymentStatus} onChange={(e) => setF({ paymentStatus: e.target.value })}>
          <option value="">Thanh toán: Tất cả</option><option value="unpaid">Chưa thanh toán</option><option value="paid">Đã thanh toán</option>
        </select>
        <select aria-label="Sắp xếp" value={filters.sort} onChange={(e) => setF({ sort: e.target.value })}>
          <option value="asc">Đặt trước xử lý trước (cũ → mới)</option><option value="desc">Mới nhất trước</option>
        </select>
        <button type="button" className="btn btn-sm" onClick={() => setF({ q })}>Lọc</button>
      </div>
      <div className="panel table-wrap">
        {res && (
          <table className="table orders-table">
            <tbody>
              {custom
                ? <tr><th>Mã đơn</th><th>Ngày đặt</th><th>Kiểu dáng & hoa</th><th>Ngày giao</th><th>Tổng tiền</th><th>Trạng thái</th><th></th></tr>
                : <tr><th>Mã đơn</th><th>Ngày đặt</th><th>Người nhận</th><th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th></th></tr>}
              {res.data.length ? res.data.map((o) => (
                <tr key={o._id} className={o.status === 'pending' ? 'row-pending' : ''}>
                  {custom ? (
                    <>
                      <td><b>{o.code}</b><br /><small className="muted">{o.receiverName} – {o.receiverPhone}</small></td>
                      <td>{fmtDateTime(o.createdAt)}</td>
                      <td><b>{o.styleName}</b><br /><small className="muted">{customFlowersText(o)}</small></td>
                      <td>{fmtDate(o.deliveryDate)}<br /><small className="muted">{o.deliveryTimeSlot}</small></td>
                      <td><b>{money(o.total)}</b><br /><small className="muted">{o.paymentMethod} · {payState(o, true)}</small></td>
                    </>
                  ) : (
                    <>
                      <td><b>{o.code}</b></td><td>{fmtDateTime(o.createdAt)}</td>
                      <td>{o.receiverName}<br /><small className="muted">{o.receiverPhone}</small></td><td><b>{money(o.total)}</b></td>
                      <td>{o.paymentMethod}<br /><small className="muted">{payState(o, true)}</small></td>
                    </>
                  )}
                  <td><span className={`status ${o.status}`}>{labels[o.status]}</span></td>
                  <td><button type="button" className="btn btn-outline btn-sm" onClick={() => openDetail(o._id)}>Chi tiết</button></td>
                </tr>
              )) : <tr><td colSpan="7" className="muted">Không có đơn</td></tr>}
            </tbody>
          </table>
        )}
      </div>
      {res?.pagination && <Pagination page={res.pagination.page} totalPages={res.pagination.totalPages} onGo={(page) => setFilters((f) => ({ ...f, page }))} />}
      <Modal modal={modal} onClose={() => setModal(null)} />
    </>
  );
}
