// Bắt lỗi khi vẽ một trang: hiện thông báo thay vì để trắng cả trang (header, footer vẫn còn).
// resetKey: đổi trang thì xoá lỗi cũ.
import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, key: props.resetKey };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error, info) {
    console.error('Lỗi hiển thị trang:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="container" style={{ padding: '56px 0 80px' }}>
        <div className="panel empty">
          <h1 className="page-title" style={{ marginTop: 0 }}>Trang gặp lỗi khi hiển thị</h1>
          <p className="muted">Tải lại trang để thử lại. Nếu vẫn lỗi, mở Console (F12) và gửi nội dung lỗi cho người phụ trách.</p>
          <p style={{ marginTop: 16 }}><button type="button" className="btn" onClick={() => window.location.reload()}>Tải lại trang</button></p>
        </div>
      </main>
    );
  }
}
