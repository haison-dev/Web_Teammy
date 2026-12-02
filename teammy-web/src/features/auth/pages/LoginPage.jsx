import LoginForm from "@/features/auth/components/LoginForm";

// Trang đăng nhập (truy cập trực tiếp /login hoặc khi bị chuyển hướng vì chưa đăng nhập). Trang chủ dùng LoginModal.
export default function LoginPage() {
  return (
    <div className="mx-auto mt-20 max-w-md rounded-xl border border-line-strong bg-surface p-8">
      <h1 className="font-display text-2xl font-bold text-ink">Đăng nhập</h1>
      <p className="mt-2 text-sm leading-6 text-ink-soft dark:text-ink-faint">Dùng tài khoản do nhà trường cấp để tiếp tục.</p>
      <div className="mt-8">
        <LoginForm autoFocus />
      </div>
    </div>
  );
}
