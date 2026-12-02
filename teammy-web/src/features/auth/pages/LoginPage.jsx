import { useLoginForm } from "@/features/auth/hooks/useLoginForm";

// Giao diện tạm. Logic: useLoginForm.
export default function LoginPage() {
  const { form, loading, submit } = useLoginForm();

  return (
    <form onSubmit={submit} noValidate className="mx-auto mt-16 flex max-w-sm flex-col gap-3 rounded border bg-white p-6">
      <h1 className="text-lg font-semibold">Đăng nhập</h1>
      <label className="flex flex-col text-sm">
        Email
        <input type="email" autoComplete="email" className="rounded border px-2 py-1" {...form.bind("email")} />
        {form.errors.email && <span className="text-red-600">{form.errors.email}</span>}
      </label>
      <label className="flex flex-col text-sm">
        Mật khẩu
        <input type="password" autoComplete="current-password" className="rounded border px-2 py-1" {...form.bind("password")} />
        {form.errors.password && <span className="text-red-600">{form.errors.password}</span>}
      </label>
      <button type="submit" disabled={loading} className="rounded bg-gray-900 px-3 py-2 text-white disabled:opacity-60">
        {loading ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>
    </form>
  );
}
