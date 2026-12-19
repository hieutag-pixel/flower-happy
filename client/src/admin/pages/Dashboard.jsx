// Báo cáo & thống kê: doanh thu theo ngày/tháng/năm (biểu đồ cột chồng có số liệu), đếm đơn theo trạng thái,
// top bán chạy, đơn hàng mới, khách hàng mới, khách hàng tiềm năng
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CUSTOM_STATUS, ORDER_STATUS, money } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { adminApi } from '../adminAuth.js';
import { usePageReady } from '../ui.jsx';

const PERIOD_WORD = { day: 'ngày', month: 'tháng', year: 'năm' };
const SERIES = [
  { key: 'shopRevenue', name: 'Đơn hàng chính', cls: 'rc-shop' },
  { key: 'customRevenue', name: 'Đơn theo yêu cầu', cls: 'rc-custom' },
];

// Số tiền gọn để ghi trên cột / trục: 1.250.000 -> 1,25tr; 850.000 -> 850k; 2.100.000.000 -> 2,1 tỷ
const compact = (n) => {
  const f = (v, d) => Number(v.toFixed(d)).toLocaleString('vi-VN');
  if (n >= 1e9) return `${f(n / 1e9, 2)} tỷ`;
  if (n >= 1e6) return `${f(n / 1e6, 2)}tr`;
  if (n >= 1e3) return `${f(n / 1e3, 0)}k`;
  return String(Math.round(n));
};
// Mốc trục dọc "đẹp" (1, 2, 2.5, 5 x 10^n) sao cho 4 vạch phủ hết giá trị lớn nhất
const niceStep = (max) => {
  const raw = Math.max(max, 1) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
};
// Nhãn cột: ngày "2026-11-29" -> "29/11", tháng "2026-11" -> "11/2026", năm giữ nguyên
const parts = (id) => id.split('-').reverse();
const shortLabel = (id) => (id.length === 10 ? parts(id).slice(0, 2).join('/') : parts(id).join('/'));
const fullLabel = (id) => parts(id).join('/');
const fmtDay = (d) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

function RevenueChart({ rows, period }) {
  const [asTable, setAsTable] = useState(false);
  const total = rows.reduce((s, r) => s + r.revenue, 0);
  const orders = rows.reduce((s, r) => s + r.orders, 0);
  const peak = rows.reduce((a, r) => (r.revenue > a.revenue ? r : a), rows[0]);
  const step = niceStep(peak.revenue);
  const top = step * 4;
  const ticks = [4, 3, 2, 1, 0].map((i) => i * step);
  const word = PERIOD_WORD[period];
  return (
    <>
      {/* Số liệu tóm tắt của khoảng đang xem */}
      <div className="rc-summary">
        <div><small>Tổng doanh thu</small><b>{money(total)}</b></div>
        <div><small>Đơn hoàn thành</small><b>{orders}</b></div>
        <div><small>Trung bình mỗi {word} có doanh thu</small><b>{money(Math.round(total / rows.length))}</b></div>
        <div><small>{word[0].toUpperCase() + word.slice(1)} cao nhất</small><b>{money(peak.revenue)}</b><small>{fullLabel(peak._id)}</small></div>
      </div>
      <div className="rc-tools">
        <div className="rc-legend" aria-hidden={asTable}>
          {SERIES.map((s) => <span key={s.key}><i className={`rc-sw ${s.cls}`} />{s.name}</span>)}
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setAsTable((v) => !v)}>{asTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}</button>
      </div>

      {asTable ? (
        <div className="table-wrap">
          <table className="table rc-table">
            <thead><tr><th>Thời gian</th><th>Đơn hàng chính</th><th>Đơn theo yêu cầu</th><th>Tổng doanh thu</th><th>Số đơn</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}><td>{fullLabel(r._id)}</td><td>{money(r.shopRevenue)}</td><td>{money(r.customRevenue)}</td><td><b>{money(r.revenue)}</b></td><td>{r.orders}</td></tr>
              ))}
              <tr className="rc-total"><td>Tổng</td><td>{money(rows.reduce((s, r) => s + r.shopRevenue, 0))}</td><td>{money(rows.reduce((s, r) => s + r.customRevenue, 0))}</td><td><b>{money(total)}</b></td><td>{orders}</td></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rc" role="img" aria-label={`Biểu đồ doanh thu theo ${word}: tổng ${money(total)}, cao nhất ${money(peak.revenue)} ngày ${fullLabel(peak._id)}`}>
          {/* Trục dọc: doanh thu (đ) */}
          <div className="rc-y" aria-hidden="true">
            {ticks.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{compact(t)}</span>)}
          </div>
          <div className="rc-plot">
            {/* Nhiều cột thì cuộn ngang; mỗi cột tối thiểu 44px để số tiền trên đầu cột không chồng nhau */}
            <div className="rc-scroll" style={{ minWidth: rows.length * 44 }}>
              <div className="rc-area">
                {ticks.map((t) => <div key={t} className={`rc-grid${t === 0 ? ' base' : ''}`} style={{ bottom: `${(t / top) * 100}%` }} />)}
                <div className="rc-cols">
                  {rows.map((r) => (
                    <div className="rc-col" key={r._id} tabIndex={0}
                      aria-label={`${fullLabel(r._id)}: ${money(r.revenue)}, ${r.orders} đơn`}>
                      <div className="rc-stack" style={{ height: `${(r.revenue / top) * 100}%` }}>
                        <span className="rc-val">{compact(r.revenue)}</span>
                        {r.customRevenue > 0 && <div className="rc-seg rc-custom" style={{ flexGrow: r.customRevenue }} />}
                        {r.shopRevenue > 0 && <div className="rc-seg rc-shop" style={{ flexGrow: r.shopRevenue }} />}
                      </div>
                      {/* Ô chi tiết khi rê chuột / Tab tới cột */}
                      <div className="rc-tip" role="tooltip">
                        <b>{fullLabel(r._id)}</b>
                        <span><i className="rc-sw rc-shop" />Đơn chính: {money(r.shopRevenue)}</span>
                        <span><i className="rc-sw rc-custom" />Theo yêu cầu: {money(r.customRevenue)}</span>
                        <span>Tổng: <b>{money(r.revenue)}</b> · {r.orders} đơn</span>
                      </div>
                      <div className="rc-x">{shortLabel(r._id)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <p className="hint" style={{ margin: '8px 0 0' }}>Chỉ tính đơn đã hoàn thành. Đơn vị: đồng (tr = triệu, k = nghìn).</p>
    </>
  );
}

export default function Dashboard() {
  const [period, setPeriod] = useState('day');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  usePageReady(loaded);

  const load = useCallback(async (q) => {
    if (q.from && q.to && q.from > q.to) { toast('Ngày "Từ" phải trước hoặc bằng ngày "đến"', 'err'); return; }
    const p = new URLSearchParams({ period: q.period });
    if (q.from) p.set('from', q.from);
    if (q.to) p.set('to', q.to);
    try { setData((await adminApi(`/admin/stats?${p}`)).data); }
    catch (e) { toast(e.message, 'err'); }
    setLoaded(true);
  }, []);
  useEffect(() => { load({ period: 'day', from: '', to: '' }); }, [load]);

  const s = data?.summary;
  return (
    <>
      <div className="bar">
        <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Xem theo">
          <option value="day">Theo ngày</option><option value="month">Theo tháng</option><option value="year">Theo năm</option>
        </select>
        <label htmlFor="st-from" style={{ margin: 0 }}>Từ</label><input id="st-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <label htmlFor="st-to" style={{ margin: 0 }}>đến</label><input id="st-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <button type="button" className="btn btn-sm" onClick={() => load({ period, from, to })}>Xem</button>
      </div>
      <div>
        {!data ? 'Đang tải…' : (
          <>
            <div className="stat-cards">
              <div className="stat"><small>Doanh thu (đơn hoàn thành)</small><b>{money(s.revenue)}</b>
                <small>Đơn chính {money(s.shopRevenue)} · Theo yêu cầu {money(s.customRevenue)}</small></div>
              <div className="stat"><small>Đơn hoàn thành</small><b>{s.completedOrders + s.completedCustomOrders}</b>
                <small>{s.completedOrders} đơn chính · {s.completedCustomOrders} theo yêu cầu</small></div>
              <div className="stat"><small>Khách hàng</small><b>{s.totalUsers}</b></div>
              <div className="stat"><small>Sản phẩm</small><b>{s.totalProducts}</b></div>
              <div className="stat"><small>Mã giảm giá đang chạy</small><b>{s.activeDiscounts}</b></div>
            </div>
            <div className="panel">
              <h3>Doanh thu theo {PERIOD_WORD[data.range?.period || period]}</h3>
              {data.revenue.length
                ? <RevenueChart rows={data.revenue} period={data.range?.period || period} />
                : <p className="muted">Chưa có doanh thu trong khoảng thời gian này.</p>}
            </div>
            <h3 style={{ marginTop: 20 }}>Đơn hàng chính theo trạng thái</h3>
            <div className="stat-cards">
              {Object.entries(ORDER_STATUS).map(([k, v]) => <div className="stat" key={k}><small>{v}</small><b>{data.statusCount[k] || 0}</b></div>)}
            </div>
            <h3>Đơn theo yêu cầu theo trạng thái</h3>
            <div className="stat-cards">
              {Object.entries(CUSTOM_STATUS).map(([k, v]) => <div className="stat" key={k}><small>{v}</small><b>{data.customStatusCount[k] || 0}</b></div>)}
            </div>

            {/* Hàng cuối 3 ô: Top bán chạy | Đơn hàng mới | Khách hàng mới + Khách hàng tiềm năng */}
            <div className="grid3">
              <div className="panel"><h3>Top bán chạy</h3>
                <table className="table"><tbody>
                  {data.bestSellers.map((p) => <tr key={p._id}><td><img src={p.thumbnail} alt="" /></td><td>{p.name}</td><td>Đã bán <b>{p.sold}</b></td></tr>)}
                </tbody></table>
              </div>

              <div className="panel"><h3>Đơn hàng mới</h3>
                {data.newOrders.length ? (
                  <ul className="dash-list">
                    {data.newOrders.map((o) => (
                      <li key={o._id}>
                        <div className="dash-row">
                          <Link to={o.type === 'custom' ? '/admin/don-yeu-cau' : '/admin/don-hang'}><b>{o.code}</b></Link>
                          <b>{money(o.total)}</b>
                        </div>
                        <div className="dash-row muted">
                          <span>{o.user?.fullName || o.receiverName} · {o.type === 'custom' ? 'Theo yêu cầu' : 'Đơn chính'}</span>
                          <span className={`status ${o.status}`}>{(o.type === 'custom' ? CUSTOM_STATUS : ORDER_STATUS)[o.status]}</span>
                        </div>
                        <small className="muted">{new Date(o.createdAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</small>
                      </li>
                    ))}
                  </ul>
                ) : <p className="muted">Chưa có đơn hàng.</p>}
              </div>

              <div className="dash-split">
                <div className="panel"><h3>Khách hàng mới</h3>
                  {data.newCustomers.length ? (
                    <ul className="dash-list">
                      {data.newCustomers.map((u) => (
                        <li key={u._id}>
                          <div className="dash-row"><b>{u.fullName}</b><small className="muted">{fmtDay(u.createdAt)}</small></div>
                          <small className="muted">{u.email}</small>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="muted">Chưa có khách hàng.</p>}
                </div>
                <div className="panel"><h3>Khách hàng tiềm năng</h3>
                  <p className="hint" style={{ marginTop: -4 }}>Chi tiêu nhiều nhất (đơn đã hoàn thành)</p>
                  {data.potentialCustomers.length ? (
                    <ul className="dash-list">
                      {data.potentialCustomers.map((c) => (
                        <li key={c._id}>
                          <div className="dash-row"><b>{c.user.fullName}</b><b>{money(c.spent)}</b></div>
                          <div className="dash-row muted"><small>{c.user.email}</small><small>{c.orders} đơn</small></div>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="muted">Chưa có khách mua thành công.</p>}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
