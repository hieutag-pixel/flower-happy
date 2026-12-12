// Ô nhập mã giảm giá + ví mã của tài khoản. Dùng ở phần Tạm tính của giỏ hàng và ở trang thanh toán.
// onApply(code): tính lại tiền với mã đó, mã sai thì ném lỗi (ô nhập giữ chữ khách gõ và báo lỗi ngay dưới).
import { useEffect, useState } from 'react';
import { toast } from '../lib/toast.js';
import { Vouchers } from './Vouchers.jsx';

export default function DiscountBox({ applied, onApply, vouchers = [], id = 'discountCode' }) {
  const [codeInput, setCodeInput] = useState(applied || '');
  const [codeError, setCodeError] = useState('');
  useEffect(() => setCodeInput(applied || ''), [applied]);

  const apply = async (code) => {
    try {
      await onApply(code);
      setCodeError('');
      toast(code ? `Đã áp dụng mã ${code}` : 'Đã bỏ mã giảm giá');
    } catch (e) {
      setCodeError(code ? `${code}: ${e.message}` : e.message);
      document.getElementById(id)?.focus();
    }
  };
  // Ô trống mà chưa có mã thì nhắc nhập; ô trống khi đang có mã là bỏ mã; gõ lại đúng mã đang dùng thì chỉ báo lại
  const applyTyped = () => {
    const code = codeInput.trim().toUpperCase();
    if (!code && !applied) { setCodeError('Vui lòng nhập mã giảm giá'); document.getElementById(id)?.focus(); return; }
    if (code && code === applied) { toast(`Mã ${code} đang được áp dụng`); return; }
    apply(code);
  };

  return (
    <div className="discount-box">
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <input id={id} placeholder="Mã giảm giá" aria-label="Mã giảm giá" autoComplete="off" spellCheck={false} style={{ textTransform: 'uppercase' }}
          value={codeInput} aria-invalid={codeError ? 'true' : undefined} aria-describedby={codeError ? `${id}-err` : undefined}
          onChange={(e) => { setCodeInput(e.target.value); setCodeError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyTyped(); } }} />
        <button type="button" className="btn btn-outline btn-sm" onClick={applyTyped}>Áp dụng</button>
      </div>
      {codeError && <p id={`${id}-err`} className="field-msg err" role="alert">{codeError}</p>}
      <Vouchers list={vouchers} applied={applied} onUse={apply} />
    </div>
  );
}
