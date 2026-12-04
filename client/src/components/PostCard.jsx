// Thẻ bài viết (trang chủ, trang Bài viết). showDate: hiện ngày đăng phía trên tiêu đề
import { Link } from 'react-router-dom';
import { fmtDate } from '../lib/format.js';
import { PATHS } from '../paths.js';

export default function PostCard({ post: p, showDate = false }) {
  return (
    <Link className="card post-card" to={PATHS.post(p.slug)}>
      <img src={p.thumbnail || '/images/logo-sm.png'} alt={p.title} loading="lazy" />
      <div className="body">
        {showDate && <small className="muted">{fmtDate(p.createdAt)}</small>}
        <h3>{p.title}</h3>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>{p.summary || ''}</p>
      </div>
    </Link>
  );
}
