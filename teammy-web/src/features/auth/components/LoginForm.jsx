import { useLoginForm } from "@/features/auth/hooks/useLoginForm";

const INPUT =
  "mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-1 focus:ring-blue-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:ring-blue-400";

// Form đăng nhập dùng chung cho trang /login và modal đăng nhập. Logic: useLoginForm.
export default function LoginForm({ onSuccess, autoFocus = false }) {
  const { form, loading, submit } = useLoginForm({ onSuccess });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        Email
        <input
          type="email"
          autoComplete="email"
          autoFocus={autoFocus}
          placeholder="ten@truong.edu.vn"
          className={INPUT}
          {...form.bind("email")}
        />
        {form.errors.email && <span className="mt-1.5 block text-xs font-normal text-red-600 dark:text-red-400">{form.errors.email}</span>}
      </label>

      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        Mật khẩu
        <input type="password" autoComplete="current-password" className={INPUT} {...form.bind("password")} />
        {form.errors.password && <span className="mt-1.5 block text-xs font-normal text-red-600 dark:text-red-400">{form.errors.password}</span>}
      </label>

      <button
        type="submit"
        disabled={loading}
        className="btn-primary w-full px-4 py-2.5 text-sm"
      >
        {loading ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>
    </form>
  );
}
