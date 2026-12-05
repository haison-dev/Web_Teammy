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
        {intervention.phaseNote && <p className="rounded-xl bg-sunken p-3 text-sm text-ink-soft">{intervention.phaseNote}</p>}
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
        {intervention.optionsError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được danh sách lựa chọn.</p>}
        {request?.type === "topic" && (
          <Field label="Đề tài đang mở" error={form.errors.topicId}>
            <select className="field-input" disabled={intervention.optionsLoading} {...form.bind("topicId")}>
              <option value="">Chọn đề tài</option>
              {intervention.topics.map((topic) => <option key={topic.topicId} value={topic.topicId}>{topic.title}</option>)}
            </select>
          </Field>
        )}
        {request?.type === "mentors" && (
          <>
            <Field label="Mentor chính" error={form.errors.primaryMentorId}>
              <select className="field-input" disabled={intervention.optionsLoading} {...form.bind("primaryMentorId")}>
                <option value="">Chọn mentor chính</option>
                {intervention.mentors.map((mentor) => <option key={mentor.mentorId} value={mentor.mentorId}
                  disabled={!mentor.isAvailable && !request.mentorIds?.includes(mentor.mentorId)}>
                  {mentor.displayName} ({mentor.groupCount}/{mentor.maxGroups})
                </option>)}
              </select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-ink">Đồng mentor</legend>
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {intervention.mentors.filter((mentor) => mentor.mentorId !== form.values.primaryMentorId).map((mentor) => (
                  <label key={mentor.mentorId} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.values.mentorIds.includes(mentor.mentorId)}
                      disabled={!mentor.isAvailable && !request.mentorIds?.includes(mentor.mentorId)}
                      onChange={(event) => form.setFieldValue("mentorIds", event.target.checked
                        ? [...form.values.mentorIds, mentor.mentorId]
                        : form.values.mentorIds.filter((id) => id !== mentor.mentorId))} />
                    {mentor.displayName} ({mentor.groupCount}/{mentor.maxGroups})
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <Field label="Lý do" error={form.errors.reason} aside={<CharCounter value={form.values.reason} max={REASON_MAX} />}>
          <textarea rows={3} className="field-input" {...form.bind("reason")} />
        </Field>
      </div>
    </Modal>
  );
}
