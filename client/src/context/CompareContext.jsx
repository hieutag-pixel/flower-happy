// So sánh sản phẩm: lưu trên trình duyệt (localStorage fh_compare như bản cũ), tối đa 4
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { toast } from '../lib/toast.js';

const KEY = 'fh_compare';
const MAX = 4;
const CompareContext = createContext(null);

function readIds() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
function writeIds(ids) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* trình duyệt chặn lưu */ }
}

export function CompareProvider({ children }) {
  const [ids, setIdsState] = useState(readIds);

  const setIds = useCallback((next) => { writeIds(next); setIdsState(next); }, []);

  const toggle = useCallback((id) => {
    if (ids.includes(id)) return setIds(ids.filter((x) => x !== id));
    if (ids.length >= MAX) return toast(`Chỉ so sánh tối đa ${MAX} sản phẩm`, 'err');
    setIds([...ids, id]);
  }, [ids, setIds]);

  const clear = useCallback(() => setIds([]), [setIds]);

  // Chọn ở tab khác thì tab này cập nhật theo
  useEffect(() => {
    const onStorage = (e) => { if (e.key === KEY || e.key === null) setIdsState(readIds()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Danh sách có thể còn mã sản phẩm cũ (đã xoá, hoặc đổi mã sau khi seed lại).
  // Khi mở web, hỏi lại server và bỏ những mã không còn tồn tại.
  useEffect(() => {
    const saved = readIds();
    if (!saved.length) return;
    let alive = true;
    api(`/products/compare?ids=${saved.join(',')}`)
      .then(({ data }) => {
        if (!alive) return;
        const exist = data.map((p) => p._id);
        const kept = readIds().filter((id) => exist.includes(id));
        if (kept.length !== readIds().length) { writeIds(kept); setIdsState(kept); }
      })
      .catch(() => { /* mất mạng thì giữ nguyên */ });
    return () => { alive = false; };
  }, []);

  const value = useMemo(() => ({ ids, has: (id) => ids.includes(id), toggle, clear, setIds }), [ids, toggle, clear, setIds]);
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export const useCompare = () => useContext(CompareContext);
