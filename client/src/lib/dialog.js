// Hộp thoại xác nhận trong trang, thay cho window.confirm / window.prompt của trình duyệt
// (hộp thoại trình duyệt không theo giao diện của web và trên vài trình duyệt nhúng không bấm được).
//   if (await confirmDialog({ message: 'Xoá địa chỉ này?', okText: 'Xoá', danger: true })) ...
//   const reason = await promptDialog({ message: 'Lý do huỷ đơn?', defaultValue: 'Đổi ý' }); // null = bấm Thôi
// <DialogHost /> (components/DialogHost.jsx) đăng ký hàm hiển thị khi được gắn vào trang.
let show = null;

export function registerDialog(fn) {
  show = fn;
  return () => { if (show === fn) show = null; };
}

function open(opts) {
  if (!show) {
    // Chưa có DialogHost (không nên xảy ra): quay về hộp thoại của trình duyệt
    if (opts.input) return Promise.resolve(window.prompt(opts.message, opts.defaultValue || ''));
    return Promise.resolve(window.confirm(opts.message));
  }
  return new Promise((resolve) => show({ ...opts, resolve }));
}

export const confirmDialog = (opts) => open({ okText: 'Đồng ý', cancelText: 'Thôi', ...opts, input: false });
export const promptDialog = (opts) => open({ okText: 'Xác nhận', cancelText: 'Thôi', ...opts, input: true });
