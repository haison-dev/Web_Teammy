import { Search } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { useAddMember } from "@/features/groups/hooks/useGroupPanels";

// Hộp thoại của trang chi tiết nhóm: mời thành viên, sửa thông tin nhóm, yêu cầu đóng nhóm.

/** Mời thành viên: tìm theo email (bỏ người đã có nhóm), chọn một người rồi gửi lời mời. Logic: useAddMember. */
export function InviteMemberModal({ open, groupId, onClose, onInvited }) {
  const m = useAddMember({ open, groupId, onAdd: onInvited, onClose });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mời thành viên"
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={onClose}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={!m.selected} onClick={m.invite}>
            Gửi lời mời
          </button>
        </>
      }
    >
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        Email sinh viên
        <span className="relative block">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 mt-0.75 -translate-y-1/2 text-slate-400" />
          <input autoFocus className={`${INPUT_CLASS} pl-10`} placeholder="ten@truong.edu.vn" value={m.query} onChange={(e) => m.setQuery(e.target.value)} />
        </span>
      </label>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Chỉ hiện sinh viên chưa có nhóm trong học kỳ này.</p>

      <div className="mt-4 min-h-24">
        {m.loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Đang tìm...</p>
        ) : m.selected ? (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-900 px-4 py-3 dark:border-white">
            <UserBadge user={m.selected} />
            <span className="ml-auto text-xs font-medium text-slate-500 dark:text-slate-400">Đã chọn</span>
          </div>
        ) : m.results.length > 0 ? (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {m.results.map((u) => (
              <li key={u.userId}>
                <button type="button" onClick={() => m.select(u)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <UserBadge user={u} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          m.query.trim() && <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">Không tìm thấy sinh viên phù hợp.</p>
        )}
      </div>
    </Modal>
  );
}

function UserBadge({ user }) {
  const name = user.name || user.email;
  return (
    <>
      {user.photoURL ? (
        <img src={user.photoURL} alt="" className="h-9 w-9 rounded-full object-cover" />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
          {(name || "?").charAt(0).toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{name}</span>
        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</span>
      </span>
    </>
  );
}

/** Sửa tên, mô tả, số thành viên tối đa. Logic: useGroupEditForm. */
export function EditGroupModal({ edit }) {
  const close = () => !edit.editSubmitting && edit.setEditOpen(false);
  return (
    <Modal
      open={edit.editOpen}
      onClose={close}
      title="Sửa thông tin nhóm"
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={close}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={edit.editSubmitting} onClick={edit.handleSubmitEdit}>
            {edit.editSubmitting ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Tên nhóm
          <input className={INPUT_CLASS} value={edit.editForm.name} onChange={(e) => edit.handleEditChange("name", e.target.value)} />
          {edit.editErrors.name && <span className="mt-1 block text-xs font-normal text-rose-600 dark:text-rose-400">Vui lòng nhập tên nhóm.</span>}
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Mô tả
          <textarea rows={4} className={INPUT_CLASS} value={edit.editForm.description} onChange={(e) => edit.handleEditChange("description", e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Số thành viên tối đa
          <input
            type="number"
            min={1}
            className={`${INPUT_CLASS} w-32`}
            value={edit.editForm.maxMembers}
            onChange={(e) => edit.handleEditChange("maxMembers", e.target.value)}
          />
        </label>
      </div>
    </Modal>
  );
}

/** Xác nhận gửi yêu cầu đóng nhóm (mentor duyệt). */
export function CloseGroupModal({ page }) {
  return (
    <Modal
      open={page.closeGroupModalOpen}
      onClose={page.closeCloseGroup}
      title="Yêu cầu đóng nhóm"
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={page.closeCloseGroup}>
            Hủy
          </button>
          <button
            type="button"
            disabled={page.closeGroupLoading}
            onClick={page.requestClose}
            className="rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {page.closeGroupLoading ? "Đang gửi..." : "Gửi yêu cầu"}
          </button>
        </>
      }
    >
      <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">
        Yêu cầu sẽ được gửi tới mentor để xác nhận. Sau khi nhóm đóng, mọi dữ liệu chỉ còn xem được, không chỉnh sửa.
      </p>
    </Modal>
  );
}
