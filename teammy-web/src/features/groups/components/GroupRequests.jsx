import Avatar from "@/shared/components/Avatar";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Cột phải của trang Nhóm của tôi (chỉ trưởng nhóm): đơn ứng tuyển chờ duyệt và lời mời đang chờ. HDSD nằm chung ở đầu trang. Logic: useMyGroups.

function Panel({ title, count, children }) {
  return (
    <section className="card-raised overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        {count > 0 && <span className="rounded-full bg-brand-500 px-2 text-xs font-bold leading-5 text-white">{count}</span>}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }) {
  return <p className="px-5 pb-6 pt-2 text-sm text-ink-faint">{children}</p>;
}

/** Một dòng người gửi: avatar, tên, phụ đề, nội dung, hai nút. */
function RequestRow({ name, subtitle, message, time, avatarUrl, busy, onAccept, onReject }) {
  return (
    <li className="px-5 py-4">
      <div className="flex items-start gap-3">
        <Avatar name={name} url={avatarUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-semibold text-ink">{name}</p>
            {time && <span className="shrink-0 text-xs text-ink-faint">{timeAgoFrom(time)}</span>}
          </div>
          {subtitle && <p className="truncate text-xs text-ink-faint">{subtitle}</p>}
          {message && <p className="mt-2 rounded-2xl bg-sunken px-3 py-2 text-sm leading-6 text-ink-soft">{message}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={onReject} className="btn-ghost flex-1 py-1.5 text-sm">
              Từ chối
            </button>
            <button type="button" disabled={busy} onClick={onAccept} className="btn-primary flex-1 py-1.5 text-sm">
              Chấp nhận
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

export default function GroupRequests({ page }) {
  const applicationGroups = page.activeApplications; // [[groupId, requests[]], ...]
  const multipleGroups = page.groups.filter((g) => g.isLeader).length > 1;

  return (
    <div className="space-y-4">

      <Panel title="Đơn ứng tuyển chờ duyệt" count={page.pendingTotal}>
        {page.pendingLoading ? (
          <Empty>Đang tải...</Empty>
        ) : applicationGroups.length === 0 ? (
          <Empty>Chưa có đơn ứng tuyển nào. Đăng bài tuyển trên diễn đàn để nhận đơn.</Empty>
        ) : (
          applicationGroups.map(([groupId, requests]) => (
            <div key={groupId}>
              {multipleGroups && (
                <p className="bg-sunken px-5 py-2 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                  {page.groupsById.get(groupId)?.title || "Nhóm"}
                </p>
              )}
              <ul className="divide-y divide-line">
                {requests.map((req) => (
                  <RequestRow
                    key={req.id}
                    name={req.name}
                    subtitle={req.email}
                    message={req.message}
                    time={req.requestedAt}
                    avatarUrl={req.avatarUrl}
                    onAccept={() => page.handleApprove(groupId, req)}
                    onReject={() => page.handleReject(groupId, req)}
                  />
                ))}
              </ul>
            </div>
          ))
        )}
      </Panel>

      <Panel title="Lời mời đang chờ" count={page.invitations.length}>
        {page.invitationsLoading ? (
          <Empty>Đang tải...</Empty>
        ) : page.invitations.length === 0 ? (
          <Empty>Không có lời mời nào đang chờ.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {page.invitations.map((inv) => (
              <RequestRow
                key={inv.id}
                name={inv.displayName || inv.name || inv.email || "Người dùng"}
                subtitle={inv.type === "mentor_invitation" ? "Lời mời mentor" : inv.email}
                message={inv.message}
                time={inv.createdAt || inv.requestedAt}
                avatarUrl={inv.avatarUrl}
                busy={page.acceptingInvitationId === inv.id || page.rejectingInvitationId === inv.id}
                onAccept={() => page.handleAcceptInvitation(inv)}
                onReject={() => page.handleDeclineInvitation(inv)}
              />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
