import { useQuery } from "@tanstack/react-query";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useGroupIntervention } from "@/features/groups/hooks/useGroupIntervention";
import GroupInterventionModal from "@/features/groups/components/GroupInterventionModal";
import { useActivationMinimum } from "@/features/groups/hooks/useActivationMinimum";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { getErrorMessage } from "@/shared/api/apiError";
import ProfilePreviewModal from "@/features/profile/components/ProfilePreviewModal";
import { useProfilePreviewTarget } from "@/features/profile/hooks/useProfilePreviewTarget";

// Danh sách thành viên của nhóm cho moderator, kèm thao tác chuyển nhóm và loại thành viên.
export default function GroupMembersPanel({ groupId, group }) {
  const members = useQuery(groupQueries.members(groupId));
  const intervention = useGroupIntervention();
  const preview = useProfilePreviewTarget();
  const canIntervene = usePermission("groups.intervene");
  const canAssign = usePermission("groups.assign_topic_mentor");
  const canChangeStatus = usePermission("groups.lifecycle_override");
  const context = { groupId, groupName: group.name, semesterId: group.semester?.semesterId,
    majorId: group.major?.majorId, primaryMentorId: group.mentor?.userId,
    mentorIds: (group.mentors ?? []).map((mentor) => mentor.userId) };
  const minMembers = useActivationMinimum(group.maxMembers, group.semester?.semesterId);
  const locked = group.status === "closed";

  return (
    <section className="card-raised">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <h2 className="font-display text-lg font-bold text-ink">
          Thành viên{members.data && ` (${members.data.length}/${group.maxMembers})`}
        </h2>
        {canIntervene && !locked && (
          <span className="flex gap-2">
            <button type="button" className="btn-outline" onClick={() => intervention.start("merge", { groupId, groupName: group.name })}>Gộp vào nhóm khác</button>
            <button type="button" className="btn-outline" onClick={() => intervention.start("dissolve", { groupId, groupName: group.name })}>Giải tán nhóm</button>
          </span>
        )}
      </div>
      <div className="space-y-3 border-b border-line p-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-ink-soft">Đề tài</dt><dd className="font-medium">{group.topic?.title ?? "Chưa có đề tài"}</dd></div>
          <div><dt className="text-ink-soft">Mentor</dt><dd className="font-medium">{group.mentors?.map((mentor) => mentor.displayName).join(", ") || "Chưa có mentor"}</dd></div>
        </dl>
        <div className="flex flex-wrap gap-2">
          {canAssign && ["active", "recruiting"].includes(group.status) && (
            <>
              <button type="button" className="btn-outline" onClick={() => intervention.start("topic", context)}>{group.topic ? "Đổi đề tài" : "Gán đề tài"}</button>
              {group.topic && <button type="button" className="btn-outline" onClick={() => intervention.start("releaseTopic", context)}>Nhả đề tài</button>}
              <button type="button" className="btn-outline" onClick={() => intervention.start("mentors", context)}>Cập nhật mentor</button>
            </>
          )}
          {canChangeStatus && group.status === "recruiting" && (
            <button type="button" className="btn-outline" disabled={group.currentMembers < minMembers || !group.topic || !group.mentor}
              onClick={() => intervention.start("activate", context)}>Kích hoạt đặc biệt</button>
          )}
          {canChangeStatus && ["active", "pending_close"].includes(group.status) && (
            <button type="button" className="btn-outline" onClick={() => intervention.start("close", context)}>Đóng thay mentor</button>
          )}
        </div>
        {canChangeStatus && group.status === "recruiting" && (group.currentMembers < minMembers || !group.topic || !group.mentor) &&
          <p className="text-sm text-ink-soft">Cần ít nhất {minMembers} thành viên, đề tài và mentor để kích hoạt đặc biệt.</p>}
      </div>
      {members.isPending && <p role="status" className="p-4 text-sm text-ink-soft">Đang tải thành viên…</p>}
      {members.error && <p role="alert" className="p-4 text-sm text-rose-700 dark:text-rose-300">{getErrorMessage(members.error, "Không tải được thành viên.")}</p>}
      <ul className="divide-y divide-line">
        {members.data?.map((member) => (
          <li key={member.userId} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <span>
              <button type="button" className="font-semibold text-ink hover:underline"
                onClick={() => preview.show({ userId: member.userId, name: member.displayName, email: member.email })}>{member.displayName}</button>
              <span className="ml-2 text-ink-soft">{member.email} · {member.role === "leader" ? "Trưởng nhóm" : "Thành viên"}</span>
            </span>
            {canIntervene && !locked && member.role !== "leader" && (
              <span className="flex gap-2">
                <button type="button" className="btn-outline" onClick={() => intervention.start("leader", { groupId, user: member })}>Đặt làm trưởng nhóm</button>
                <button type="button" className="btn-outline" onClick={() => intervention.start("transfer", { groupId, user: member })}>Chuyển nhóm</button>
                <button type="button" className="btn-outline" onClick={() => intervention.start("remove", { groupId, user: member })}>Loại khỏi nhóm</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <GroupInterventionModal intervention={intervention} />
      <ProfilePreviewModal open={Boolean(preview.target)} userId={preview.target?.userId} fallback={preview.target ?? {}} onClose={preview.hide} />
    </section>
  );
}
