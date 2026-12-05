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
  if (v.valueMissing) return el.type === 'date' || el.tagName === 'SELECT' ? `Vui lòng chọn ${name || 'giá trị'}` : `Vui lòng nhập ${name || 'đủ thông tin'}`;
  if (v.patternMismatch) return el.title ? `${name ? cap(name) : 'Giá trị'}: ${el.title}` : 'Giá trị chưa đúng định dạng';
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
  toast(viMessage(bad), 'err');
  bad.focus();
  return false;
}
