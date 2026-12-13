import { Navigate } from "react-router-dom";
import { useFirstPasswordChange } from "@/features/auth/hooks/useFirstPasswordChange";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import { LOGIN_ROUTE_STATE, ROUTER_URL } from "@/shared/constants/routes";
import Field from "@/shared/components/ui/Field";

export default function FirstPasswordChangePage() {
  const user = useAuthStore((state) => state.userInfo);
  const { busy, error, submit, signOut } = useFirstPasswordChange();
  if (!user) return <Navigate to={ROUTER_URL.COMMON.HOME} state={LOGIN_ROUTE_STATE} replace />;
  if (!user.mustChangePassword) return <Navigate to={getHomePath(user.role)} replace />;

  return (
    <main className="mx-auto my-12 max-w-md card-raised p-8">
      <h1 className="font-display text-2xl font-bold text-ink">Đổi mật khẩu lần đầu</h1>
      <p className="mb-6 mt-2 text-sm text-ink-soft">Đặt mật khẩu riêng để tiếp tục sử dụng Teammy.</p>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Mật khẩu tạm">
          <input className="field-input" type="password" name="currentPassword" autoComplete="current-password" required />
        </Field>
        <Field label="Mật khẩu mới" hint="Ít nhất 8 ký tự và khác mật khẩu tạm.">
          <input className="field-input" type="password" name="newPassword" autoComplete="new-password" minLength={8} required />
        </Field>
        <Field label="Nhập lại mật khẩu mới">
          <input className="field-input" type="password" name="confirmPassword" autoComplete="new-password" required />
        </Field>
        {error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-between gap-3 pt-2">
          <button type="button" className="btn-outline" onClick={signOut} disabled={busy}>Đăng xuất</button>
          <button className="btn-primary" disabled={busy}>{busy ? "Đang lưu…" : "Đổi mật khẩu"}</button>
        </div>
      </form>
    </main>
  );
}
