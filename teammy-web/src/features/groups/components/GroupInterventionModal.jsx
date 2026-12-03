import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import { REASON_MAX } from "@/features/groups/hooks/useGroupIntervention";

// Hộp thoại can thiệp nhóm: chọn nhóm đích (xếp, chuyển) và nhập lý do. Logic: useGroupIntervention.
export default function GroupInterventionModal({ intervention }) {
  const { request, form, targetGroups } = intervention;
  const needsGroup = ["place", "transfer", "merge"].includes(request?.type);
  const targetLabel = request?.type === "merge" ? "Nhóm giữ lại" : "Nhóm đích";

  return (
    <Modal
      open={Boolean(request)}
      onClose={intervention.close}
      title={intervention.title}
      description={request ? `${intervention.subject}. Thao tác được ghi nhật ký và báo cho những người liên quan.` : ""}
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
        {intervention.warning && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">{intervention.warning}</p>}
        {needsGroup && (
          <Field label={targetLabel} error={form.errors.targetGroupId}
            hint={!intervention.groupsLoading && !targetGroups.length ? "Không có nhóm cùng kỳ, cùng ngành và đủ chỗ." : undefined}>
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
