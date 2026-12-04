// Bản cũ mỗi trang là một lần tải lại nên luôn mở ở đầu trang. Bản React giữ đúng như vậy khi đổi trang.
import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}
