import { Crown, Sparkles } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import Badge from "@/shared/components/ui/Badge";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import MatchBadge from "@/features/matching/components/MatchBadge";
import { FORMATION_ROLE_LABELS } from "@/features/matching/utils/skillLevels";
import { FORMATION_REASON_MAX, useFormationDraft, useTeamFormation } from "@/features/groups/hooks/useTeamFormation";
import { usePermission } from "@/features/auth/hooks/usePermission";

// Xem nhóm đề xuất: tên sửa được, chọn trưởng nhóm, bỏ nhóm không muốn tạo. Logic: useFormationDraft.
function FormationReview({ preview, semesterId, onDone }) {
  const canIntervene = usePermission("groups.intervene");
  const draft = useFormationDraft(preview, semesterId, onDone);

  return (
    <div className="space-y-4 p-4">
      <p className="text-sm text-ink-soft">
        Sĩ số {preview.minSize}–{preview.maxSize} thành viên mỗi nhóm. Sinh viên được chia theo chuyên ngành và vị trí Frontend/Backend để mỗi nhóm đủ người làm.
      </p>
      {preview.notes.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-sunken p-3 text-sm text-ink-soft">
          {preview.notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}

      <ul className="grid gap-4 lg:grid-cols-2">
        {draft.groups.map((group) => (
          <li key={group.index} className={`rounded-2xl border border-line p-4 ${group.selected ? "" : "opacity-50"}`}>
            <div className="flex flex-wrap items-center gap-3">
              <input type="checkbox" aria-label={`Tạo nhóm ${group.name}`} checked={group.selected} onChange={() => draft.toggle(group.index)} />
              <input
                className="field-input max-w-[12rem] py-1.5"
                aria-label="Tên nhóm"
                value={group.name}
                maxLength={100}
                disabled={!group.selected}
                onChange={(event) => draft.rename(group.index, event.target.value)}
              />
              <Badge>{group.majorName}</Badge>
              <MatchBadge match={{ matchPercent: group.matchPercent }} className="ml-auto" />
            </div>
            <ul className="mt-3 divide-y divide-line">
              {group.members.map((member) => (
                <li key={member.userId} className="flex items-center gap-3 py-2">
                  <Avatar name={member.displayName} url={member.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{member.displayName}</span>
                  {member.role && <Badge tone="blue">{FORMATION_ROLE_LABELS[member.role] ?? member.role}</Badge>}
                  <button
                    type="button"
                    disabled={!group.selected}
                    aria-pressed={member.userId === group.leaderUserId}
                    aria-label={`Chọn ${member.displayName} làm trưởng nhóm`}
                    title="Trưởng nhóm"
                    onClick={() => draft.setLeader(group.index, member.userId)}
                    className={`btn-icon size-8 ${member.userId === group.leaderUserId ? "text-amber-500" : "text-ink-faint"}`}
                  >
                    <Crown size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      {preview.leftovers.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-ink">Chưa xếp được ({preview.leftovers.length})</h3>
          <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
            {preview.leftovers.map((student) => (
              <li key={student.userId} className="flex flex-wrap justify-between gap-2 px-4 py-2 text-sm">
                <span className="font-medium text-ink">{student.displayName}{student.majorName && ` · ${student.majorName}`}</span>
                <span className="text-ink-soft">{student.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canIntervene && preview.groups.length > 0 && (
        <div className="space-y-3 border-t border-line pt-4">
          <Field label="Ghi chú cho nhật ký (không bắt buộc)" aside={<CharCounter value={draft.reason} max={FORMATION_REASON_MAX} />}>
            <textarea className="field-input" rows={2} maxLength={FORMATION_REASON_MAX} value={draft.reason} onChange={(event) => draft.setReason(event.target.value)} />
          </Field>
          {draft.nameError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{draft.nameError}</p>}
          <button type="button" className="btn-primary" disabled={draft.submitting || !draft.selectedCount || Boolean(draft.nameError)} onClick={draft.confirm}>
            {draft.submitting ? "Đang tạo nhóm..." : `Tạo ${draft.selectedCount} nhóm đã chọn`}
          </button>
        </div>
      )}
    </div>
  );
}

// Khối "Gom nhóm tự động" ở trang Giám sát nhóm: bấm để xem đề xuất cho sinh viên chưa có nhóm.
export default function TeamFormationPanel({ semesterId }) {
  const formation = useTeamFormation(semesterId);

  return (
    <section className="card-raised">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Gom nhóm cho sinh viên chưa có nhóm</h2>
          <p className="mt-1 text-sm text-ink-soft">Hệ thống đề xuất nhóm theo chuyên ngành, kỹ năng và vị trí. Bạn xem lại rồi mới tạo nhóm.</p>
        </div>
        <div className="flex gap-2">
          {formation.preview && <button type="button" className="btn-ghost" onClick={formation.dismiss}>Đóng đề xuất</button>}
          <button type="button" className="btn-outline" disabled={!semesterId || formation.loading} onClick={formation.request}>
            <Sparkles size={15} /> {formation.loading ? "Đang tính..." : formation.preview ? "Tính lại" : "Đề xuất gom nhóm"}
          </button>
        </div>
      </div>
      {formation.error && <p role="alert" className="p-4 text-sm text-rose-700 dark:text-rose-300">{formation.error}</p>}
      {formation.preview && (
        <FormationReview key={formation.version} preview={formation.preview} semesterId={semesterId} onDone={formation.dismiss} />
      )}
    </section>
  );
}
