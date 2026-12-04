// Thông báo lỗi ô nhập bằng tiếng Việt. Không dùng validationMessage của trình duyệt
// vì nó theo ngôn ngữ của trình duyệt (Chrome tiếng Anh sẽ báo "Please fill out this field").
import { fmtDate } from './format.js';

const labelOf = (el) => (el.labels?.[0]?.textContent || '').replace('*', '').trim().toLowerCase();

export function viMessage(el) {
  const v = el.validity;
  const name = labelOf(el);
  if (v.valueMissing) return el.type === 'date' || el.tagName === 'SELECT' ? `Vui lòng chọn ${name || 'giá trị'}` : `Vui lòng nhập ${name || 'đủ thông tin'}`;
  if (v.patternMismatch) return el.title ? `${name ? `${name[0].toUpperCase()}${name.slice(1)}` : 'Giá trị'}: ${el.title}` : 'Giá trị chưa đúng định dạng';
  if (v.rangeUnderflow) return el.type === 'date' ? `Ngày sớm nhất có thể chọn là ${fmtDate(el.min)}` : `Giá trị nhỏ nhất là ${el.min}`;
  if (v.rangeOverflow) return el.type === 'date' ? `Ngày muộn nhất có thể chọn là ${fmtDate(el.max)}` : `Giá trị lớn nhất là ${el.max}`;
  if (v.typeMismatch) return el.type === 'email' ? 'Email chưa đúng định dạng' : 'Giá trị chưa hợp lệ';
  if (v.tooShort) return `Cần ít nhất ${el.minLength} ký tự`;
  return 'Giá trị chưa hợp lệ';
}
