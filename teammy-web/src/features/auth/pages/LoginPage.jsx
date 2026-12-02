import LoginForm from "@/features/auth/components/LoginForm";

// Trang đăng nhập (truy cập trực tiếp /login hoặc khi bị chuyển hướng vì chưa đăng nhập). Trang chủ dùng LoginModal.
export default function LoginPage() {
  return (
    <div className="mx-auto mt-20 max-w-md rounded-xl border border-slate-300 bg-white p-8 dark:border-slate-700 dark:bg-slate-900">
      <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">Đăng nhập</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">Dùng tài khoản do nhà trường cấp để tiếp tục.</p>
      <div className="mt-8">
        <LoginForm autoFocus />
      </div>
    </div>
  );
}
