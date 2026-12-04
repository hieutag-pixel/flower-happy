// Báo cáo & thống kê: doanh thu theo ngày/tháng/năm, đếm đơn theo trạng thái, top bán chạy, sắp hết hàng
import { useCallback, useEffect, useState } from 'react';
import { CUSTOM_STATUS, ORDER_STATUS, money } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { adminApi } from '../adminAuth.js';
import { usePageReady } from '../ui.jsx';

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
  const max = data ? Math.max(...data.revenue.map((r) => r.revenue), 1) : 1;
  // Nhãn cột: ngày "2026-11-29" -> "29/11", tháng "2026-11" -> "11/2026", năm giữ nguyên. Ô gợi ý ghi đủ ngày/tháng/năm.
  const parts = (id) => id.split('-').reverse();
  const shortLabel = (id) => (id.length === 10 ? parts(id).slice(0, 2).join('/') : parts(id).join('/'));
  const fullLabel = (id) => parts(id).join('/');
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
              <h3>Doanh thu</h3>
              {data.revenue.length ? (
                <div className="chart">
                  {data.revenue.map((r) => (
                    <div className="col" key={r._id} title={`${fullLabel(r._id)}: ${money(r.revenue)} (${r.orders} đơn) – đơn chính ${money(r.shopRevenue)}, theo yêu cầu ${money(r.customRevenue)}`}>
                      <div className="fill" style={{ height: `${(r.revenue / max) * 100}%` }} />
                      <div className="lbl">{shortLabel(r._id)}</div>
                    </div>
                  ))}
                </div>
              ) : <p className="muted">Chưa có doanh thu trong khoảng thời gian này.</p>}
            </div>
            <h3 style={{ marginTop: 20 }}>Đơn hàng chính theo trạng thái</h3>
            <div className="stat-cards">
              {Object.entries(ORDER_STATUS).map(([k, v]) => <div className="stat" key={k}><small>{v}</small><b>{data.statusCount[k] || 0}</b></div>)}
            </div>
            <h3>Đơn theo yêu cầu theo trạng thái</h3>
            <div className="stat-cards">
              {Object.entries(CUSTOM_STATUS).map(([k, v]) => <div className="stat" key={k}><small>{v}</small><b>{data.customStatusCount[k] || 0}</b></div>)}
            </div>
            <div className="grid2">
              <div className="panel"><h3>Top bán chạy</h3>
                <table className="table"><tbody>
                  {data.bestSellers.map((p) => <tr key={p._id}><td><img src={p.thumbnail} alt="" /></td><td>{p.name}</td><td>Đã bán <b>{p.sold}</b></td></tr>)}
                </tbody></table>
              </div>
              <div className="panel"><h3>Sắp hết hàng (≤ 5)</h3>
                <table className="table"><tbody>
                  {data.lowStock.length
                    ? data.lowStock.map((p) => <tr key={p._id}><td><img src={p.thumbnail} alt="" /></td><td>{p.name}</td><td>Tồn <b>{p.stock}</b></td></tr>)
                    : <tr><td className="muted">Không có</td></tr>}
                </tbody></table>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
