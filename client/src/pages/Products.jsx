// Danh sách sản phẩm: tìm kiếm, lọc theo dịp tặng và kiểu dáng, khoảng giá, sắp xếp, phân trang.
// Bộ lọc nằm trên URL (?q=&category=&style=&sort=&minPrice=&maxPrice=&page=) nên tải lại trang
// hay gửi link cho người khác vẫn giữ nguyên kết quả. Đổi bộ lọc thì thay URL, không thêm lịch sử (như bản cũ).
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Pagination from '../components/Pagination.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';

const SORTS = [
  ['newest', 'Mới nhất'],
  ['best', 'Bán chạy'],
  ['price_asc', 'Giá tăng dần'],
  ['price_desc', 'Giá giảm dần'],
];
const FILTER_KEYS = ['q', 'category', 'style', 'sort', 'minPrice', 'maxPrice', 'page'];

// Mỗi mục lọc là một link thật tới URL đã lọc: bấm thường thì lọc tại chỗ,
// Ctrl/Cmd + bấm thì mở kết quả ở tab mới
function FilterGroup({ items, value, hrefFor, onPick }) {
  const link = (slug, name) => (
    <Link
      key={slug || 'all'}
      to={hrefFor(slug)}
      replace
      preventScrollReset
      onClick={onPick}
      className={value === slug ? 'active' : ''}
      aria-current={value === slug ? 'true' : undefined}
    >
      {name}
    </Link>
  );
  return <div>{link('', 'Tất cả')}{items.map((c) => link(c.slug, c.name))}</div>;
}

export default function Products() {
  useTitle('Sản phẩm');
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => {
    const f = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));
    f.sort = f.sort || 'newest';
    f.page = Number(f.page) || 1;
    return f;
  }, [params]);

  const [categories, setCategories] = useState(null); // null = đang tải
  const [result, setResult] = useState({ loading: true, items: [], pagination: null, error: '' });
  const [minPrice, setMinPrice] = useState(filters.minPrice);
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice);
  // Điện thoại: bộ lọc thu vào nút "Lọc" để sản phẩm hiện ngay màn hình đầu. Máy tính luôn hiện (CSS ẩn nút).
  const [filterOpen, setFilterOpen] = useState(false);
  const closeFilter = () => setFilterOpen(false);

  // Tìm từ khoá mới ở header: về đầu trang như bản cũ (bản cũ tải lại cả trang)
  useEffect(() => { window.scrollTo(0, 0); }, [filters.q]);

  // Ô giá hiện lại theo URL (ví dụ tìm kiếm mới ở header thì ô giá trống lại)
  useEffect(() => { setMinPrice(filters.minPrice); setMaxPrice(filters.maxPrice); }, [filters.minPrice, filters.maxPrice]);

  // URL sau khi đổi bộ lọc. Đổi gì khác ngoài trang thì quay về trang 1.
  const buildSearch = (base, changes) => {
    const next = new URLSearchParams(base);
    if (!('page' in changes)) next.delete('page');
    Object.entries(changes).forEach(([k, v]) => (v && !(k === 'page' && v === 1) && !(k === 'sort' && v === 'newest') ? next.set(k, v) : next.delete(k)));
    return next;
  };
  const buildSearchHref = (changes) => {
    const q = buildSearch(params, changes).toString();
    return q ? `${PATHS.products}?${q}` : PATHS.products;
  };
  const hrefFor = (key) => (slug) => {
    const q = buildSearch(params, { [key]: slug }).toString();
    return q ? `${PATHS.products}?${q}` : PATHS.products;
  };

  // Tính từ URL hiện tại của trình duyệt: React Router không xếp hàng các lần setParams,
  // nên đọc window.location để hai thao tác liền nhau không ghi đè nhau.
  const update = (changes) => {
    setParams(() => buildSearch(window.location.search, changes), { replace: true });
  };

  useEffect(() => {
    let alive = true;
    api('/categories')
      .then(({ data }) => { if (alive) setCategories(data); })
      .catch(() => { if (alive) setCategories([]); }); // vẫn hiển thị sản phẩm
    return () => { alive = false; };
  }, []);

  // Link cũ dạng ?category=<kiểu dáng> (VD ?category=gio-hoa) -> chuyển sang nhóm kiểu dáng
  const legacyStyle = categories && !filters.style && categories.find((c) => c.slug === filters.category)?.type === 'style';
  useEffect(() => {
    if (!legacyStyle) return;
    setParams(() => {
      const next = new URLSearchParams(window.location.search);
      next.set('style', next.get('category'));
      next.delete('category');
      return next;
    }, { replace: true });
  }, [legacyStyle, setParams]);

  const query = useMemo(() => {
    const q = new URLSearchParams({ ...filters, page: String(filters.page), limit: '12' });
    [...q.keys()].forEach((k) => !q.get(k) && q.delete(k));
    return q.toString();
  }, [filters]);

  useEffect(() => {
    if (!categories || legacyStyle) return; // chờ danh mục để chuyển link cũ trước khi tải
    let alive = true;
    setResult((r) => ({ ...r, loading: true, error: '' }));
    api(`/products?${query}`)
      .then((res) => { if (alive) setResult({ loading: false, items: res.data, pagination: res.pagination, error: '' }); })
      .catch((e) => { if (alive) setResult({ loading: false, items: [], pagination: null, error: e.message }); });
    return () => { alive = false; };
  }, [query, categories, legacyStyle]);

  // Trang vượt quá số trang (gõ tay ?page=99 hoặc bộ lọc làm ít kết quả đi): chuyển về trang cuối có sản phẩm
  const lastPage = result.pagination?.totalPages || 0;
  useEffect(() => {
    if (!result.loading && lastPage && filters.page > lastPage) update({ page: lastPage });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.loading, lastPage, filters.page]);

  const applyPrice = () => {
    if (Number(minPrice) < 0 || Number(maxPrice) < 0) return toast('Giá không được là số âm', 'err');
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) return toast('Giá "Từ" phải nhỏ hơn hoặc bằng giá "Đến"', 'err');
    update({ minPrice, maxPrice });
    closeFilter();
  };

  const cats = categories || [];
  const picked = [filters.category, filters.style].map((s) => cats.find((c) => c.slug === s)).filter(Boolean);
  const activeCount = [filters.category, filters.style, filters.minPrice || filters.maxPrice].filter(Boolean).length;
  const title = filters.q ? `Kết quả cho "${filters.q}"` : picked.length ? picked.map((c) => c.name).join(' · ') : 'Tất cả sản phẩm';

  return (
    <main className="container shop">
      <aside className={`filter-box${filterOpen ? ' open' : ''}`}>
        <button type="button" className="btn btn-outline btn-block filter-toggle" aria-expanded={filterOpen} aria-controls="filterBody" onClick={() => setFilterOpen((o) => !o)}>
          <Icon name="sliders" />{filterOpen ? 'Đóng bộ lọc' : `Lọc sản phẩm${activeCount ? ` (${activeCount})` : ''}`}
        </button>
        <div id="filterBody" className="filter-body">
        {/* Hai nhóm lọc độc lập: chọn "Sinh nhật" rồi chọn "Giỏ hoa" sẽ ra giỏ hoa sinh nhật */}
        <h4 style={{ marginTop: 0 }}>Dịp tặng</h4>
        <FilterGroup items={cats.filter((c) => c.type === 'occasion')} value={filters.category} hrefFor={hrefFor('category')} onPick={closeFilter} />
        <h4>Kiểu dáng</h4>
        <FilterGroup items={cats.filter((c) => c.type === 'style')} value={filters.style} hrefFor={hrefFor('style')} onPick={closeFilter} />
        <h4>Khoảng giá</h4>
        <div className="row" style={{ gap: 8 }}>
          <input type="number" placeholder="Từ" min="0" step="50000" aria-label="Giá từ" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
          <input type="number" placeholder="Đến" min="0" step="50000" aria-label="Giá đến" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        </div>
        <button type="button" className="btn btn-sm btn-block" style={{ marginTop: 10 }} onClick={applyPrice}>Áp dụng</button>
        </div>
      </aside>
      <section>
        <div className="toolbar">
          <h1 style={{ margin: 0, fontSize: 28 }}>{title}</h1>
          <select aria-label="Sắp xếp" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </div>
        <p className="muted">{result.pagination && result.items.length ? `${result.pagination.total} sản phẩm` : ''}</p>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>
          {result.loading ? <p className="muted">Đang tải…</p>
            : result.error ? <div className="empty">{result.error}</div>
            : result.items.length ? result.items.map((p) => <ProductCard key={p._id} product={p} />)
            : (
              <div className="empty">
                <p style={{ margin: '0 0 6px' }}><b>Không tìm thấy sản phẩm phù hợp</b></p>
                <p className="muted" style={{ margin: '0 0 14px' }}>
                  {filters.q ? <>Không có sản phẩm nào khớp “{filters.q}”{activeCount ? ' với bộ lọc đang chọn' : ''}. Thử từ khoá ngắn hơn, ví dụ “hồng”, “hướng dương”.</> : 'Thử bỏ bớt bộ lọc hoặc đổi khoảng giá.'}
                </p>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                  {filters.q && <Link className="btn btn-outline btn-sm" to={buildSearchHref({ q: '' })} replace>Xoá từ khoá “{filters.q}”</Link>}
                  {activeCount > 0 && <Link className="btn btn-sm" to={PATHS.products} replace>Xem tất cả sản phẩm</Link>}
                </div>
              </div>
            )}
        </div>
        {!result.loading && result.pagination && (
          <Pagination
            page={result.pagination.page}
            totalPages={result.pagination.totalPages}
            onGo={(n) => { update({ page: n }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          />
        )}
      </section>
    </main>
  );
}
