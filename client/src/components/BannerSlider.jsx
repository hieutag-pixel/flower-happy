// Slider banner đầu trang chủ: các banner admin cài ở mục "Banner", tự chuyển sau mỗi 3 giây.
// Rê chuột hoặc đưa phím Tab vào thì dừng để khách kịp xem; bấm chấm tròn / mũi tên để chuyển tay.
// Slider rộng bằng phần nội dung (khung .container 1200px). Ảnh banner 2400 x 1040 (gấp đôi khung 1200 x 520 để màn hình nét
// vẫn rõ), khung giữ đúng tỉ lệ đó nên ảnh không bị cắt.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export const BANNER_SIZE = { width: 2400, height: 1040 };
const DELAY = 3000; // mỗi banner hiện 3 giây

// Đường dẫn trong web mở bằng React Router, link ngoài mở tab mới
function BannerLink({ url, children, ...props }) {
  if (/^https?:\/\//i.test(url)) return <a href={url} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
  return <Link to={url || '/'} {...props}>{children}</Link>;
}

// banners: mảng banner, hoặc null khi đang tải
export default function BannerSlider({ banners }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners?.length || 0;

  // Đếm lại 3 giây mỗi khi đổi banner (kể cả khi khách bấm chuyển tay)
  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), DELAY);
    return () => clearTimeout(t);
  }, [index, count, paused]);

  useEffect(() => { if (index >= count) setIndex(0); }, [count, index]);

  // Đang tải: giữ sẵn khung đúng tỉ lệ để trang không bị giật khi ảnh hiện ra
  if (banners === null) return <div className="banner-slider container" aria-hidden="true"><div className="banner-track" style={{ aspectRatio: `${BANNER_SIZE.width} / ${BANNER_SIZE.height}` }} /></div>;
  if (!count) return null;
  const go = (i) => setIndex((i + count) % count);

  return (
    <section
      className="banner-slider container"
      aria-roledescription="carousel"
      aria-label="Banner"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false); }}
    >
      <div className="banner-track" style={{ aspectRatio: `${BANNER_SIZE.width} / ${BANNER_SIZE.height}` }}>
        {banners.map((b, i) => {
          const active = i === index;
          return (
            <div key={b._id} className={`banner-slide${active ? ' active' : ''}`} aria-hidden={!active}
              role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}>
              <BannerLink url={b.url} tabIndex={active ? 0 : -1}>
                <img src={b.image} alt={b.title} width={BANNER_SIZE.width} height={BANNER_SIZE.height}
                  loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} />
              </BannerLink>
            </div>
          );
        })}
      </div>
      {count > 1 && (
        <>
          <button type="button" className="banner-arrow prev" onClick={() => go(index - 1)} aria-label="Banner trước">‹</button>
          <button type="button" className="banner-arrow next" onClick={() => go(index + 1)} aria-label="Banner sau">›</button>
          <div className="banner-dots">
            {banners.map((b, i) => (
              <button type="button" key={b._id} className={i === index ? 'active' : ''} onClick={() => go(i)}
                aria-label={`Xem banner ${i + 1}: ${b.title}`} aria-current={i === index ? 'true' : undefined} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
