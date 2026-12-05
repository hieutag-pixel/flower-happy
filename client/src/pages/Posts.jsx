// Danh sách bài viết & chi tiết bài viết
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import PostCard from '../components/PostCard.jsx';
import { api } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';
import { safeHtml } from '../lib/safeHtml.js';
import { useTitle } from '../lib/hooks.js';
import { PATHS } from '../paths.js';

export function PostList() {
  useTitle('Bài viết');
  const [state, setState] = useState({ list: null, error: '' });
  useEffect(() => {
    let alive = true;
    api('/posts').then(({ data }) => alive && setState({ list: data, error: '' })).catch((e) => alive && setState({ list: [], error: e.message }));
    return () => { alive = false; };
  }, []);
  return (
    <main className="container" style={{ paddingBottom: 56 }}>
      <h1 className="page-title">Góc chia sẻ</h1>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))' }}>
        {state.error ? <div className="empty">{state.error}</div>
          : !state.list ? null
          : state.list.length ? state.list.map((p) => <PostCard key={p._id} post={p} showDate />)
          : <div className="empty">Chưa có bài viết.</div>}
      </div>
    </main>
  );
}

export function PostDetail() {
  const { slug } = useParams();
  const [state, setState] = useState({ post: null, error: '', notFound: false });
  useTitle(state.post ? state.post.title : state.notFound ? 'Không tìm thấy bài viết' : 'Bài viết');
  useEffect(() => {
    let alive = true;
    setState({ post: null, error: '', notFound: false });
    api(`/posts/${encodeURIComponent(slug)}`)
      .then(({ data }) => alive && setState({ post: data, error: '', notFound: false }))
      .catch((e) => alive && setState({ post: null, error: e.message, notFound: e.status === 404 }));
    return () => { alive = false; };
  }, [slug]);
  const p = state.post;
  return (
    <main className="container">
      <article className="post-content">
        {state.notFound ? (
          <div className="panel empty" style={{ margin: '40px 0' }}>
            <h1 className="page-title" style={{ marginTop: 0 }}>Không tìm thấy bài viết</h1>
            <p className="muted">Bài viết có thể đã bị gỡ hoặc đường dẫn bị gõ nhầm.</p>
            <p style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
              <Link className="btn" to={PATHS.posts}>Xem các bài viết khác</Link>
              <Link className="btn btn-outline" to={PATHS.home}>Về trang chủ</Link>
            </p>
          </div>
        ) : state.error ? <div className="empty">{state.error}</div>
          : !p ? <p className="muted">Đang tải…</p>
          : (
            <>
              <p className="muted" style={{ marginTop: 32 }}>{fmtDate(p.createdAt)} • {p.author?.fullName || 'Flowers Happy'}</p>
              <h1 style={{ fontSize: 40 }}>{p.title}</h1>
              {p.thumbnail && <img src={p.thumbnail} alt="" style={{ borderRadius: 16, margin: '18px 0', width: '100%', maxHeight: 440, objectFit: 'cover' }} />}
              <p style={{ fontSize: 19 }} className="muted">{p.summary || ''}</p>
              {/* Nội dung bài viết do admin nhập (HTML đơn giản): lọc bỏ script, onerror, link javascript: trước khi hiển thị */}
              <div dangerouslySetInnerHTML={{ __html: safeHtml(p.content) }} />
              <p style={{ marginTop: 32 }}><Link className="btn btn-outline" to={PATHS.posts}><Icon name="arrowLeft" />Tất cả bài viết</Link></p>
            </>
          )}
      </article>
    </main>
  );
}
