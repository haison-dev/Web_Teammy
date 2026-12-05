import { Lock } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import { useManageRoles } from "@/features/permissions/hooks/useManageRoles";
import { GUIDES } from "@/shared/constants/guides";

// Phân quyền theo vai trò (admin). Logic: useManageRoles.
export default function ManageRolesPage() {
  const page = useManageRoles();

  return (
    <section className="space-y-6">
      <PageHeader guide={GUIDES.manageRoles}
        title="Phân quyền"
        description="Tích chọn những việc mỗi vai trò được làm. Thay đổi có hiệu lực ngay khi lưu, người dùng không cần đăng nhập lại."
      />
      {page.error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{page.error}</p>}
      {page.loading && <p className="text-sm text-ink-soft" role="status">Đang tải phân quyền…</p>}
      {!page.loading && !page.error && (
        <div className="card-raised overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-ink-soft">
              <tr>
                <th scope="col" className="p-4">Quyền</th>
                {page.roles.map((role) => (
                  <th key={role.key} scope="col" className="p-4 text-center">{role.label}</th>
                ))}
              </tr>
            </thead>
            {page.modules.map((module) => (
              <tbody key={module.module}>
                <tr className="bg-canvas">
                  <th colSpan={page.roles.length + 1} scope="colgroup" className="p-3 text-xs font-bold uppercase tracking-wider text-ink-soft">
                    {module.module}
                  </th>
                </tr>
                {module.permissions.map((permission) => (
                  <tr key={permission.key} className="border-b border-line last:border-0">
                    <td className="p-4">
                      <div className="font-medium text-ink">{permission.name}</div>
                      <div className="text-ink-soft">{permission.description}</div>
                    </td>
                    {page.roles.map((role) => {
                      const reason = page.lockReason(permission, role.key);
                      return (
                        <td key={role.key} className="p-4 text-center">
                          {/* Ổ khóa đặt tuyệt đối để ô tích luôn nằm giữa cột như các ô khác. */}
                          <span className="relative inline-flex items-center" title={reason || undefined}>
                            <input
                              type="checkbox"
                              className="h-4 w-4"
                              aria-label={`${permission.name} · ${role.label}`}
                              checked={page.has(role.key, permission.key)}
                              disabled={Boolean(reason) || Boolean(page.pendingRole)}
                              onChange={() => page.toggle(role.key, permission)}
                            />
                            {reason && <Lock size={12} className="absolute left-full ml-1 text-ink-soft" aria-hidden="true" />}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
            <tfoot className="border-t border-line">
              <tr>
                <td className="p-4 text-ink-soft">Lưu theo từng vai trò</td>
                {page.roles.map((role) => (
                  <td key={role.key} className="space-y-2 p-4 text-center">
                    <button type="button" className="btn-primary w-full" disabled={!page.isDirty(role.key) || Boolean(page.pendingRole)} onClick={() => page.save(role.key)}>
                      {page.pendingRole === role.key ? "Đang lưu…" : "Lưu"}
                    </button>
                    {page.isDirty(role.key) && (
                      <button type="button" className="btn-outline w-full" onClick={() => page.discard(role.key)}>Hoàn tác</button>
                    )}
                    <button type="button" className="btn-outline w-full" disabled={Boolean(page.pendingRole)} onClick={() => page.reset(role.key)}>
                      Khôi phục mặc định
                    </button>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
