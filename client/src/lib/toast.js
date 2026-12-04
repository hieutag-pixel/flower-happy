// Thông báo nhỏ (toast). Gọi được ở mọi nơi: toast('Đã thêm vào giỏ hàng'), toast('Lỗi...', 'err').
// <ToastHost /> (components/ToastHost.jsx) đăng ký hàm hiển thị khi được gắn vào trang.
let show = null;

export function registerToast(fn) {
  show = fn;
  return () => { if (show === fn) show = null; };
}

export function toast(msg, type = 'ok') {
  if (show) show(msg, type);
}
