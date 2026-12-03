import { Check, Search } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";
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
      description="Chỉ hiện sinh viên chưa có nhóm trong học kỳ này."
      guide={GUIDES.inviteMember}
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
      <Field label="Email sinh viên">
        <span className="relative block">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input autoFocus className="field-input pl-10" placeholder="ten@truong.edu.vn" value={m.query} onChange={(e) => m.setQuery(e.target.value)} />
        </span>
      </Field>

      <div className="mt-4 min-h-24">
        {m.loading ? (
          <p className="py-6 text-center text-sm text-ink-faint">Đang tìm...</p>
        ) : m.selected ? (
          <div className="flex items-center gap-3 rounded-2xl border-2 border-brand-400 bg-brand-50/60 px-4 py-3 dark:bg-brand-500/10">
            <UserBadge user={m.selected} />
            <span className="ml-auto flex items-center gap-1 text-xs font-bold text-brand-700 dark:text-brand-300">
              <Check size={14} /> Đã chọn
            </span>
          </div>
        ) : m.results.length > 0 ? (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border-line">
            {m.results.map((u) => (
              <li key={u.userId}>
                <button type="button" onClick={() => m.select(u)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-sunken">
                  <UserBadge user={u} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          m.query.trim() && <p className="py-6 text-center text-sm text-ink-faint">Không tìm thấy sinh viên phù hợp.</p>
        )}
      </div>
    </Modal>
  );
}

function UserBadge({ user }) {
  const name = user.name || user.email;
  return (
    <>
      <Avatar name={name} url={user.photoURL} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink">{name}</span>
        <span className="block truncate text-xs text-ink-faint">{user.email}</span>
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
        <Field label="Tên nhóm" error={edit.editErrors.name && "Vui lòng nhập tên nhóm."}>
          <input className="field-input" value={edit.editForm.name} onChange={(e) => edit.handleEditChange("name", e.target.value)} />
        </Field>
        <Field label="Mô tả">
          <textarea rows={4} className="field-input" value={edit.editForm.description} onChange={(e) => edit.handleEditChange("description", e.target.value)} />
        </Field>
        <Field label="Số thành viên tối đa" hint={edit.canChangeMaxMembers
          ? "Số tối đa phải đủ cho các thành viên hiện tại và nằm trong khoảng học kỳ cho phép."
          : "Chỉ đổi được sĩ số tối đa khi nhóm đang tuyển thành viên."}>
          <input
            type="number"
            min={1}
            className="field-input w-32"
            value={edit.editForm.maxMembers}
            disabled={!edit.canChangeMaxMembers}
            onChange={(e) => edit.handleEditChange("maxMembers", e.target.value)}
          />
        </Field>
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
            className="btn-base bg-rose-600 px-5 py-2.5 text-sm text-white hover:bg-rose-700"
          >
            {page.closeGroupLoading ? "Đang gửi..." : "Gửi yêu cầu"}
          </button>
        </>
      }
    >
      <p className="text-sm leading-6 text-ink-soft">
        Yêu cầu sẽ được gửi tới mentor để xác nhận. Sau khi nhóm đóng, mọi dữ liệu chỉ còn xem được, không chỉnh sửa.
      </p>
    </Modal>
  );
}
