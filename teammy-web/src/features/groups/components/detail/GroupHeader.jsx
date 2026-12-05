import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarDays, CalendarPlus, GraduationCap, LayoutDashboard, MoreHorizontal, Pencil, Power, UserPlus, Users } from "lucide-react";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { GroupStatusBadge } from "@/shared/components/ui/Badge";

// Đầu trang chi tiết nhóm: quay lại, tên nhóm, trạng thái, chuyên ngành, học kỳ và các nút hành động.

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

export default function GroupHeader({ page, memberCount, onInvite, canInvite }) {
  const { group } = page;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useClickOutside(() => setMenuOpen(false), menuOpen);
  const canEdit = group.canEdit && !page.isReadOnly;
  const isActive = String(group.status).toLowerCase() === "active";

  return (
    <header>
      <Link to="/my-group" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft size={15} /> Nhóm của tôi
      </Link>

      <div className="mt-5 flex flex-wrap items-center gap-5">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-brand-500 font-display text-2xl font-bold text-white">
          {initials(group.title)}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">{group.title}</h1>
            <GroupStatusBadge status={group.status} />
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
            {group.field && (
              <span className="flex items-center gap-1.5">
                <GraduationCap size={15} /> {group.field}
              </span>
            )}
            {group.semester && (
              <span className="flex items-center gap-1.5">
                <CalendarDays size={15} /> {group.semester}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Users size={15} /> {memberCount}/{group.maxMembers} thành viên
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canInvite && (
            <button type="button" onClick={onInvite} className="btn-primary px-4 py-2.5 text-sm">
              <UserPlus size={16} /> Mời thành viên
            </button>
          )}
          <Link to={page.workspacePath} className="btn-outline px-4 py-2.5 text-sm">
            <LayoutDashboard size={16} /> Bảng công việc
          </Link>
          {page.mentor && !page.isMentor && !page.isReadOnly && (
            <Link to={`/mentors/${page.mentor.userId}/schedule`} className="btn-outline px-4 py-2.5 text-sm">
              <CalendarPlus size={16} /> Đặt lịch mentor
            </Link>
          )}
          {canEdit && (
            <div ref={menuRef} className="relative">
              <button type="button" aria-label="Tùy chọn nhóm" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} className="btn-outline size-10">
                <MoreHorizontal size={18} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-20 mt-2 w-56 animate-pop-in rounded-2xl border border-line bg-surface p-1.5 text-sm shadow-pop">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      page.edit.setEditOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left font-medium text-ink hover:bg-sunken"
                  >
                    <Pencil size={15} /> Sửa thông tin nhóm
                  </button>
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        page.openCloseGroup();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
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
