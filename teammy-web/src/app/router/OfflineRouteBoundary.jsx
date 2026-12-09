import { Component } from "react";

// Trang tải bằng React.lazy có thể bị lỗi nếu mất mạng giữa lúc tải gói JavaScript.
export default class OfflineRouteBoundary extends Component {
  state = { failed: false, pathname: this.props.pathname };

  static getDerivedStateFromProps({ pathname }, state) {
    return pathname !== state.pathname ? { pathname, failed: false } : null;
  }

  static getDerivedStateFromError(error) {
    if (!/dynamically imported module|loading chunk|module script|preload css/i.test(error?.message)) throw error;
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-4 text-center text-ink">
        <p>Chưa tải được trang. Vui lòng thử lại khi có kết nối mạng.</p>
        <button type="button" className="btn-primary" disabled={this.props.offline} onClick={() => window.location.reload()}>
          Tải lại trang
        </button>
      </main>
    );
  }
}
