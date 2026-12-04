// Phiên đăng nhập lưu trong localStorage. Trang khách và trang quản trị dùng key RIÊNG
// (fh_token/fh_user và fh_admin_token/fh_admin_user) như bản cũ, nên cùng một trình duyệt
// có thể vừa đăng nhập khách (tab 1) vừa đăng nhập admin (tab 2).
// Component đọc phiên qua hook useAuth (context/AuthHooks.js); code ngoài React đọc auth.token.

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function createAuth({ tokenKey, userKey }) {
  const listeners = new Set();
  const read = () => {
    let user = null;
    try { user = JSON.parse(readStorage(userKey)); } catch { user = null; }
    return { token: readStorage(tokenKey), user };
  };
  let snapshot = read();
  const emit = () => { snapshot = read(); listeners.forEach((l) => l()); };

  // Đăng nhập / đăng xuất ở tab khác thì tab này cập nhật theo
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === tokenKey || e.key === userKey) emit();
  });

  return {
    get token() { return snapshot.token; },
    get user() { return snapshot.user; },
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    save(token, user) {
      localStorage.setItem(tokenKey, token);
      localStorage.setItem(userKey, JSON.stringify(user));
      emit();
    },
    // Cập nhật thông tin người dùng (ví dụ sau khi sửa tài khoản) mà giữ nguyên token
    setUser(user) { localStorage.setItem(userKey, JSON.stringify(user)); emit(); },
    clear() { localStorage.removeItem(tokenKey); localStorage.removeItem(userKey); emit(); },
  };
}

export const customerAuth = createAuth({ tokenKey: 'fh_token', userKey: 'fh_user' });
