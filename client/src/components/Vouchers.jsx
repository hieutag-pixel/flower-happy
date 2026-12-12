// Ví mã giảm giá của tài khoản (dùng ở giỏ hàng và trang thanh toán)
import { Link } from 'react-router-dom';
import { fmtDate, money } from '../lib/format.js';
import { PATHS } from '../paths.js';

export const voucherText = (v) =>
  `${v.type === 'percentage' ? `Giảm ${v.value}%${v.maxDiscount ? `, tối đa ${money(v.maxDiscount)}` : ''}` : `Giảm ${money(v.value)}`} · Đơn từ ${money(v.minOrder)}`;

// Ví mã giảm giá của tài khoản: mã đủ điều kiện có nút "Dùng"; mã chưa đủ thì báo cần mua thêm bao nhiêu.
export function Vouchers({ list, applied, onUse }) {
  const best = list.find((v) => v.eligible);
  const near = list.find((v) => !v.eligible && (!best || v.potential > best.amount));
  const rank = (v) => (v.code === applied ? 0 : v.eligible ? 1 : 2);
  const sorted = [...list].sort((a, b) => rank(a) - rank(b));
  const tip = !applied && best ? (
    <>Đơn của bạn dùng được mã <b>{best.code}</b>, giảm <b>{money(best.amount)}</b>. <button type="button" className="link" onClick={() => onUse(best.code)}>Dùng ngay</button></>
  ) : near ? (
    <>Mua thêm <b>{money(near.missing)}</b> để dùng mã <b>{near.code}</b> (giảm {money(near.potential)}). <Link to={PATHS.products}>Chọn thêm hoa</Link></>
  ) : null;
  return (
    <>
      <div className={tip ? 'voucher-tip' : 'voucher-tip hidden'} aria-live="polite">{tip}</div>
      <div className="vouchers">
        {list.length > 0 && (
          <>
            <div className="vouchers-title">Mã giảm giá của bạn ({list.length}){list.length > 1 && <span>Vuốt ngang để xem thêm</span>}</div>
            {/* Dải mã cuộn ngang: mã đang dùng đứng đầu, rồi tới mã dùng được, cuối cùng là mã chưa đủ điều kiện */}
            <div className="voucher-scroll" role="list">
              {sorted.map((v) => {
                const on = v.code === applied;
                return (
                  <div key={v.code} className={`voucher ${v.eligible ? '' : 'locked'} ${on ? 'on' : ''}`} role="listitem" title={v.description || undefined}>
                    <div className="voucher-info">
                      <div className="voucher-code"><b>{v.code}</b>{v.personal && <span className="variant custom">Riêng bạn</span>}</div>
                      <div className="voucher-desc">{voucherText(v)}</div>
                      {v.description && <div className="composition">{v.description}</div>}
                      <div className="composition">Còn {v.remaining} lượt · HSD {fmtDate(v.endDate)}</div>
                      {!v.eligible && <div className="composition need">Mua thêm {money(v.missing)}</div>}
                    </div>
                    {on
                      ? <button type="button" className="btn btn-outline btn-sm" onClick={() => onUse('')} aria-label={`Bỏ mã ${v.code}`}>Bỏ mã</button>
                      : <button type="button" className="btn btn-sm" disabled={!v.eligible} onClick={() => onUse(v.code)} aria-label={`Dùng mã ${v.code}`}>Dùng</button>}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}

