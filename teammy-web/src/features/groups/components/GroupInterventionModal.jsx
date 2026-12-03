import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import { REASON_MAX } from "@/features/groups/hooks/useGroupIntervention";

// Hộp thoại can thiệp nhóm: chọn nhóm đích (xếp, chuyển) và nhập lý do. Logic: useGroupIntervention.
export default function GroupInterventionModal({ intervention }) {
  const { request, form, targetGroups } = intervention;
  const needsGroup = request?.type !== "remove";

  return (
    <Modal
      open={Boolean(request)}
      onClose={intervention.close}
      title={intervention.title}
      description={request ? `Sinh viên: ${request.user.displayName}. Thao tác được ghi nhật ký và báo cho những người liên quan.` : ""}
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={intervention.close}>Hủy</button>
          <button type="button" className={BUTTON_PRIMARY} disabled={intervention.submitting} onClick={intervention.submit}>
            {intervention.submitting ? "Đang lưu..." : "Xác nhận"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {needsGroup && (
          <Field label="Nhóm đích" error={form.errors.targetGroupId}
            hint={!intervention.groupsLoading && !targetGroups.length ? "Không có nhóm cùng kỳ, cùng ngành và còn chỗ." : undefined}>
            <select className="field-input" disabled={intervention.groupsLoading} {...form.bind("targetGroupId")}>
              <option value="">Chọn nhóm</option>
              {targetGroups.map((group) => (
                <option key={group.id} value={group.id}>{group.name} ({group.currentMembers}/{group.maxMembers})</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Lý do" error={form.errors.reason} aside={<CharCounter value={form.values.reason} max={REASON_MAX} />}>
          <textarea rows={3} className="field-input" {...form.bind("reason")} />
        </Field>
      </div>
    </Modal>
  );
}
