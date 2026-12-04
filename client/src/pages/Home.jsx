// Trang chủ: banner, ưu đãi, chọn hoa theo dịp, bán chạy, hoa mới về, góc chia sẻ
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import PostCard from '../components/PostCard.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';
import { PATHS } from '../paths.js';

const PERKS = [
  ['truck', 'Giao nhanh 2 giờ', 'Nội thành'],
  ['flower', 'Hoa tươi mỗi ngày', 'Nhập vào buổi sáng'],
  ['gift', 'Thiệp viết tay', 'Miễn phí'],
  ['sliders', 'Tuỳ chỉnh số cành', 'Tăng giảm theo ý thích'],
];

export default function Home() {
  useTitle('Hoa tươi giao nhanh');
  const [data, setData] = useState({ occasions: [], best: [], newest: [], posts: [] });
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([
      api('/categories?type=occasion'),
      api('/products?sort=best&limit=4'),
      api('/products?sort=newest&limit=8'),
      api('/posts?limit=3'),
    ])
      .then(([cats, best, newest, posts]) => {
        if (alive) setData({ occasions: cats.data, best: best.data, newest: newest.data, posts: posts.data });
      })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);

  return (
    <main>
      {error && (
        <div className="container empty">
          Không tải được dữ liệu: {error}.<br />Kiểm tra server và MongoDB đã chạy, và đã chạy <b>npm run seed</b> chưa.
        </div>
      )}
      <section className="hero">
        <div className="container">
          <div>
            <p className="muted" style={{ letterSpacing: '.2em', textTransform: 'uppercase', fontSize: 13 }}>Tiệm hoa Flowers Happy</p>
            <h1>Gửi trọn yêu thương<br />trong từng <em>đoá hoa</em></h1>
            <p>Hoa tươi nhập mỗi sáng, thiết kế thủ công, giao tận tay trong 2 giờ. Bạn có thể tăng giảm số cành của mẫu có sẵn, hoặc tự chọn kiểu dáng và loại hoa theo ý mình.</p>
            <div style={{ display: 'flex', gap: 12, marginTop: 24, flexWrap: 'wrap' }}>
              <Link to={PATHS.products} className="btn">Mua hoa ngay</Link>
              <Link to={PATHS.custom} className="btn btn-outline">Đặt hoa theo yêu cầu</Link>
            </div>
          </div>
          <div className="hero-imgs">
            <img src="/images/products/may-hong-nhe-nhang-1.jpg" alt="Bó hoa Mây Hồng Nhẹ Nhàng" fetchPriority="high" />
            <img src="/images/products/vuon-nang-1.jpg" alt="Giỏ hoa Vườn Nắng" fetchPriority="high" />
          </div>
        </div>
      </section>

      <div className="container perks">
        {PERKS.map(([icon, title, sub]) => (
          <div className="perk" key={icon}><span><Icon name={icon} /></span><div><b>{title}</b><small>{sub}</small></div></div>
        ))}
      </div>

      <section className="section container">
        <div className="section-head"><h2>Chọn hoa theo dịp</h2></div>
        <div className="chips">
          {data.occasions.map((c) => (
            <Link key={c._id} className="chip" to={`${PATHS.products}?category=${encodeURIComponent(c.slug)}`}>{c.name}</Link>
          ))}
        </div>
      </section>

      <section className="section container">
        <div className="section-head"><h2>Bán chạy nhất</h2><Link to={`${PATHS.products}?sort=best`} className="btn btn-outline btn-sm">Xem tất cả</Link></div>
        <div className="grid">{data.best.map((p) => <ProductCard key={p._id} product={p} />)}</div>
      </section>

      <section className="section container">
        <div className="section-head"><h2>Hoa mới về</h2><Link to={PATHS.products} className="btn btn-outline btn-sm">Xem tất cả</Link></div>
        <div className="grid">{data.newest.map((p) => <ProductCard key={p._id} product={p} />)}</div>
      </section>

      <section className="section container">
        <div className="section-head"><h2>Góc chia sẻ</h2><Link to={PATHS.posts} className="btn btn-outline btn-sm">Tất cả bài viết</Link></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' }}>
          {data.posts.map((p) => <PostCard key={p._id} post={p} />)}
        </div>
      </section>
    </main>
  );
}
