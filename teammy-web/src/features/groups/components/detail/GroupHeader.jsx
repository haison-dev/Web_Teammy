import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, GraduationCap, LayoutDashboard, MoreHorizontal, Pencil, Power, UserPlus } from "lucide-react";
import { useClickOutside } from "@/shared/hooks/useClickOutside";

// Đầu trang chi tiết nhóm: quay lại, tên nhóm, trạng thái, chuyên ngành, học kỳ và các nút hành động.

const STATUS = {
  recruiting: { label: "Đang tuyển", className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300" },
  active: { label: "Đang hoạt động", className: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300" },
  pending_close: { label: "Chờ đóng nhóm", className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300" },
  closed: { label: "Đã đóng", className: "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400" },
};

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const BTN_OUTLINE =
  "btn-outline flex items-center gap-1.5 px-4 py-2 text-sm";

export default function GroupHeader({ page, memberCount, onInvite, canInvite }) {
  const { group } = page;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useClickOutside(() => setMenuOpen(false), menuOpen);
  const status = STATUS[String(group.status).toLowerCase()] || STATUS.recruiting;
  const canEdit = group.canEdit && !page.isReadOnly;

  return (
    <header className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <Link to="/my-group" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
        <ArrowLeft size={15} /> Nhóm của tôi
      </Link>

      <div className="mt-4 flex flex-wrap items-start gap-5">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-amber-100 font-display text-2xl font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {initials(group.title)}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">{group.title}</h1>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            {group.field && (
              <span className="flex items-center gap-1.5">
                <GraduationCap size={15} /> {group.field}
              </span>
            )}
            {group.semester && <span>{group.semester}</span>}
            <span>
              {memberCount}/{group.maxMembers} thành viên
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canInvite && (
            <button
              type="button"
              onClick={onInvite}
              className="btn-primary flex items-center gap-1.5 px-4 py-2 text-sm"
            >
              <UserPlus size={15} /> Mời thành viên
            </button>
          )}
          <Link to={page.workspacePath} className={BTN_OUTLINE}>
            <LayoutDashboard size={15} /> Không gian làm việc
          </Link>
          {canEdit && (
            <div ref={menuRef} className="relative">
              <button type="button" aria-label="Tùy chọn nhóm" onClick={() => setMenuOpen((v) => !v)} className={`${BTN_OUTLINE} px-2.5`}>
                <MoreHorizontal size={18} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-20 mt-2 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 text-sm dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      page.edit.setEditOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Pencil size={15} /> Sửa thông tin nhóm
                  </button>
                  {String(group.status).toLowerCase() === "active" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        page.openCloseGroup();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    >
                      <Power size={15} /> Yêu cầu đóng nhóm
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
