import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { useGroupMonitoring } from "@/features/groups/hooks/useGroupMonitoring";
import { useGroupIntervention } from "@/features/groups/hooks/useGroupIntervention";
import { useMentorLimitForm } from "@/features/groups/hooks/useMentorLimitForm";
import GroupInterventionModal from "@/features/groups/components/GroupInterventionModal";
import TeamFormationPanel from "@/features/groups/components/TeamFormationPanel";
import { usePermission } from "@/features/auth/hooks/usePermission";
import PageHeader from "@/shared/components/ui/PageHeader";
import Field from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";

const formatDate = (value) => value ? dayjs(value).format("DD/MM/YYYY") : "Chưa có";

function GroupLink({ groupId, name }) {
  return <Link className="font-semibold text-ink underline decoration-brand-400 underline-offset-4" to={`/moderator/group/${groupId}/workspace`}>{name}</Link>;
}

function MonitoringSection({ title, count, empty, children }) {
  return (
    <section className="card-raised">
      <h2 className="border-b border-line p-4 font-display text-lg font-bold text-ink">{title}{typeof count === "number" && ` (${count})`}</h2>
      {empty ? <p className="p-4 text-sm text-ink-soft">{empty}</p> : children}
    </section>
  );
}

function GroupAlerts({ overview }) {
  const { groups, overdueTasksThreshold, feedbackStaleDays } = overview;
  return (
    <MonitoringSection title="Nhóm cần theo dõi" count={groups.length} empty={!groups.length && "Chưa có nhóm cần theo dõi trong kỳ này."}>
      <ul className="divide-y divide-line">
        {groups.map((group) => (
          <li key={group.groupId} className="flex flex-wrap justify-between gap-2 p-4 text-sm">
            <GroupLink groupId={group.groupId} name={group.name} />
            <ul className="space-y-1 text-ink-soft">
              {(group.overdueTasks >= overdueTasksThreshold || group.slippedMilestones > 0) && (
                <li>{group.overdueTasks} việc quá hạn · {group.slippedMilestones} cột mốc trễ</li>
              )}
              {group.feedbackIsStale && (
                <li>Mentor chưa giao yêu cầu nào trong {feedbackStaleDays} ngày · Gần nhất: {formatDate(group.lastFeedbackAt)}</li>
              )}
              {group.understaffedWithTopic && <li>Nhóm đã giữ đề tài và thiếu thành viên.</li>}
              {group.inactiveMembers > 0 && <li>{group.inactiveMembers} tài khoản bị vô hiệu hóa vẫn chiếm chỗ trong nhóm.</li>}
              {group.awaitingActivation && (
                <li>Chưa kích hoạt sau hạn chọn đề tài · {group.currentMembers}/{group.maxMembers} thành viên
                  {!group.hasTopic && " · Chưa có đề tài"}{!group.hasMentor && " · Chưa có mentor"}
                </li>
              )}
            </ul>
          </li>
        ))}
      </ul>
    </MonitoringSection>
  );
}

function UnassignedStudents({ page, intervention }) {
  const canIntervene = usePermission("groups.intervene");
  const students = page.students;
  const lastPage = Math.max(1, Math.ceil((students?.total ?? 0) / (students?.pageSize ?? 25)));
  return (
    <MonitoringSection title="Sinh viên chưa có nhóm" count={students?.total}
      empty={!students?.items.length && (page.studentsLoading ? "Đang tải danh sách…" : "Không có sinh viên chưa vào nhóm trong học kỳ này.")}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr><th scope="col" className="p-4">Họ tên</th><th scope="col" className="p-4">Chuyên ngành</th><th scope="col" className="p-4">Vị trí mong muốn</th>{canIntervene && <th scope="col" className="p-4"><span className="sr-only">Thao tác</span></th>}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {students?.items.map((student) => (
              <tr key={student.userId}><td className="p-4 font-medium text-ink">{student.displayName}</td><td className="p-4">{student.majorName || "—"}</td><td className="p-4">{student.positionName || "—"}</td>
                {canIntervene && (
                  <td className="p-4 text-right">
                    <button type="button" className="btn-outline" onClick={() => intervention.start("place", { user: student, semesterId: page.semesterId })}>Xếp vào nhóm</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {lastPage > 1 && (
        <div className="flex items-center justify-end gap-3 border-t border-line p-3 text-sm">
          <button className="btn-outline" disabled={page.studentsLoading || students.page <= 1} onClick={() => page.selectPage(students.page - 1)}>Trang trước</button>
          <span>{students.page}/{lastPage}</span>
          <button className="btn-outline" disabled={page.studentsLoading || students.page >= lastPage} onClick={() => page.selectPage(students.page + 1)}>Trang sau</button>
        </div>
      )}
    </MonitoringSection>
  );
}

function MentorLimitForm({ semesterId, limit }) {
  const form = useMentorLimitForm(semesterId, limit);
  return (
    <form className="card-raised flex flex-wrap items-end gap-3 p-4" onSubmit={form.submit}>
      <Field label="Số nhóm tối đa mỗi mentor trong kỳ">
        <input className="field-input" type="number" required min="1" max={2147483647} value={form.value} onChange={(event) => form.setValue(event.target.value)} />
      </Field>
      <button className="btn-primary" disabled={form.saving || form.unchanged}>Lưu giới hạn</button>
    </form>
  );
}

export default function GroupMonitoringPage() {
  const page = useGroupMonitoring();
  const intervention = useGroupIntervention();
  const { overview } = page;
  const canAssign = usePermission("groups.assign_topic_mentor");
  const canEditPolicy = usePermission("semesters.policy");
  const policyExists = page.semesters.find((semester) => semester.semesterId === page.semesterId)?.policy;

  return (
    <div className="space-y-5">
      <PageHeader title="Giám sát nhóm" guide={GUIDES.groupMonitoring}
        actions={<Link className="btn-outline" to="/moderator/group">Danh sách nhóm</Link>} />
      <Field label="Học kỳ">
        <select className="field-input max-w-xs" value={page.semesterId ?? ""} onChange={(event) => page.selectSemester(event.target.value)}>
          {!page.semesters.length && <option value="">Chưa có học kỳ</option>}
          {page.semesters.map((semester) => <option key={semester.semesterId} value={semester.semesterId}>{semester.season} {semester.year}{semester.isActive ? " · Đang hoạt động" : ""}</option>)}
        </select>
      </Field>
      {page.error && <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">{page.error}</p>}
      {page.loading && <p role="status" className="text-sm text-ink-soft">Đang tải tổng quan…</p>}
      {overview && (
        <>
          <GroupAlerts overview={overview} />
          {canEditPolicy && policyExists && <MentorLimitForm key={`${page.semesterId}:${overview.maxGroupsPerMentor}`} semesterId={page.semesterId} limit={overview.maxGroupsPerMentor} />}
          <div className="grid gap-5 lg:grid-cols-2">
            <MonitoringSection title="Mentor đã đủ suất" count={overview.mentorsAtCapacity.length}
              empty={!overview.mentorsAtCapacity.length && "Chưa có mentor nào đạt giới hạn số nhóm."}>
              <ul className="divide-y divide-line">
                {overview.mentorsAtCapacity.map((mentor) => (
                  <li key={mentor.mentorId} className="flex justify-between gap-3 p-4 text-sm"><span>{mentor.displayName}</span><span>{mentor.groupCount}/{overview.maxGroupsPerMentor} nhóm</span></li>
                ))}
              </ul>
            </MonitoringSection>
            <MonitoringSection title={`Lời mời mentor chờ từ ${overview.mentorInvitationStaleDays} ngày`} count={overview.staleMentorInvitations.length}
              empty={!overview.staleMentorInvitations.length && "Chưa có lời mời chờ lâu."}>
              <ul className="divide-y divide-line">
                {overview.staleMentorInvitations.map((invite) => (
                  <li key={invite.invitationId} className="p-4 text-sm">
                    <GroupLink groupId={invite.groupId} name={invite.groupName} />
                    <p className="mt-1 text-ink-soft">{invite.mentorName} · {invite.topicTitle} · {formatDate(invite.createdAt)}</p>
                    {canAssign && <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="btn-outline" onClick={() => intervention.start("remind", invite)}>Nhắc mentor</button>
                      <button type="button" className="btn-outline" onClick={() => intervention.start("revoke", invite)}>Thu hồi lời mời</button>
                    </div>}
                  </li>
                ))}
              </ul>
            </MonitoringSection>
          </div>
          {!page.error && <TeamFormationPanel key={page.semesterId} semesterId={page.semesterId} />}
          {!page.error && <UnassignedStudents page={page} intervention={intervention} />}
        </>
      )}
      <GroupInterventionModal intervention={intervention} />
    </div>
  );
}
