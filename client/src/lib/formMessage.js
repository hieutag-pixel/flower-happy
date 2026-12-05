// Thông báo lỗi ô nhập bằng tiếng Việt. Không dùng validationMessage của trình duyệt
// vì nó theo ngôn ngữ của trình duyệt (Chrome tiếng Anh sẽ báo "Please fill out this field").
import { fmtDate } from './format.js';
import { toast } from './toast.js';

// Tên ô lấy từ nhãn: "Họ tên *" -> "họ tên"; viết tắt toàn chữ hoa như "SĐT" giữ nguyên
const labelOf = (el) => {
  const t = (el.labels?.[0]?.textContent || el.getAttribute('aria-label') || '').replace('*', '').trim();
  return t === t.toUpperCase() ? t : t.charAt(0).toLowerCase() + t.slice(1);
};
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function viMessage(el) {
  const v = el.validity;
  const name = labelOf(el);
  if (v.valueMissing) {
    if (el.type === 'date' || el.tagName === 'SELECT' || el.type === 'radio') return `Vui lòng chọn ${name || 'giá trị'}`;
    // Nhãn đã bắt đầu bằng "nhập" (vd "Nhập lại mật khẩu") thì không lặp chữ: "Vui lòng nhập lại mật khẩu"
    return /^nhập\s/i.test(name) ? `Vui lòng ${name}` : `Vui lòng nhập ${name || 'đủ thông tin'}`;
  }
  if (v.patternMismatch) return el.title ? `${name ? cap(name) : 'Giá trị'}: ${el.title}` : 'Giá trị chưa đúng định dạng';
  if (v.badInput) return `${name ? cap(name) : 'Ô này'} phải là số`;
  if (v.stepMismatch) return `${name ? cap(name) : 'Ô này'} phải là số nguyên`;
  if (v.rangeUnderflow) return el.type === 'date' ? `Ngày sớm nhất có thể chọn là ${fmtDate(el.min)}` : `Giá trị nhỏ nhất là ${el.min}`;
  if (v.rangeOverflow) return el.type === 'date' ? `Ngày muộn nhất có thể chọn là ${fmtDate(el.max)}` : `Giá trị lớn nhất là ${el.max}`;
  if (v.typeMismatch) return el.type === 'email' ? 'Email chưa đúng định dạng' : 'Giá trị chưa hợp lệ';
  if (v.tooShort) return `${name ? cap(name) : 'Ô này'} cần ít nhất ${el.minLength} ký tự`;
  return 'Giá trị chưa hợp lệ';
}

// Kiểm tra cả form (form có noValidate): ô sai đầu tiên thì báo bằng toast tiếng Việt và đưa con trỏ vào ô đó.
// Trả về true khi mọi ô hợp lệ.
export function validateForm(form) {
  const bad = [...form.elements].find((el) => el.willValidate && !el.checkValidity());
  if (!bad) return true;
  const msg = viMessage(bad);
  showFieldError(bad, msg);
  toast(msg, 'err');
  bad.focus();
  return false;
}

// Hiện lỗi ngay dưới ô nhập (thuộc tính data-error trên khung .field, CSS vẽ dòng chữ đỏ).
// Không chèn phần tử mới vào DOM để khỏi đụng tới React. Lỗi tự mất khi người dùng sửa ô đó.
export function showFieldError(el, msg) {
  if (!el) return;
  const box = el.closest('.field') || el.parentElement;
  el.setAttribute('aria-invalid', 'true');
  if (box) box.setAttribute('data-error', msg);
  const clear = () => {
    el.removeAttribute('aria-invalid');
    if (box) box.removeAttribute('data-error');
    el.removeEventListener('input', clear);
    el.removeEventListener('change', clear);
  };
  el.addEventListener('input', clear);
  el.addEventListener('change', clear);
}

// Quy tắc mật khẩu (trùng với backend utils/helpers.js): tối thiểu 8 ký tự, có chữ và số
export const PASSWORD_HINT = 'Ít nhất 8 ký tự, gồm cả chữ và số';
export const passwordError = (v) => {
  const s = String(v || '');
  return s.length < 8 || !/[A-Za-z]/.test(s) || !/\d/.test(s) ? 'Mật khẩu cần ít nhất 8 ký tự, gồm cả chữ và số' : '';
};

// Báo lỗi gắn với một ô theo name trong form (dùng cho lỗi tự kiểm tra hoặc lỗi từ server)
export function fieldError(form, name, msg) {
  const el = form?.elements?.namedItem?.(name);
  const target = el && el.length !== undefined && !el.tagName ? el[0] : el;
  if (target) { showFieldError(target, msg); target.focus?.(); }
  toast(msg, 'err');
}
