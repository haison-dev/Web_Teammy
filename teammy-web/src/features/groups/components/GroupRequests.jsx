import { Inbox, MailCheck } from "lucide-react";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Cột phải của trang Nhóm của tôi (chỉ trưởng nhóm): đơn ứng tuyển chờ duyệt và lời mời đang chờ. Logic: useMyGroups.

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function Panel({ icon, title, count, children }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          {icon}
          {title}
        </h2>
        {count > 0 && <span className="rounded-full bg-rose-500 px-2 text-xs font-bold leading-5 text-white">{count}</span>}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }) {
  return <p className="px-5 py-6 text-center text-sm text-slate-500 dark:text-slate-400">{children}</p>;
}

/** Một dòng người gửi: avatar, tên, phụ đề, nội dung, hai nút. */
function RequestRow({ name, subtitle, message, time, avatarUrl, busy, onAccept, onReject }) {
  return (
    <li className="px-5 py-4">
      <div className="flex items-start gap-3">
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
            {initials(name)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{name}</p>
            {time && <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">{timeAgoFrom(time)}</span>}
          </div>
          {subtitle && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          {message && <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-950 dark:text-slate-300">{message}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onReject}
              className="flex-1 rounded-full border border-slate-300 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Từ chối
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onAccept}
              className="flex-1 rounded-full bg-slate-900 py-1.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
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
      <Panel icon={<Inbox size={16} className="text-blue-600 dark:text-blue-400" />} title="Đơn ứng tuyển chờ duyệt" count={page.pendingTotal}>
        {page.pendingLoading ? (
          <Empty>Đang tải...</Empty>
        ) : applicationGroups.length === 0 ? (
          <Empty>Chưa có đơn ứng tuyển nào.</Empty>
        ) : (
          applicationGroups.map(([groupId, requests]) => (
            <div key={groupId}>
              {multipleGroups && (
                <p className="bg-stone-50 px-5 py-2 text-xs font-medium uppercase tracking-wider text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  {page.groupsById.get(groupId)?.title || "Nhóm"}
                </p>
              )}
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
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

      <Panel icon={<MailCheck size={16} className="text-violet-600 dark:text-violet-400" />} title="Lời mời đang chờ" count={page.invitations.length}>
        {page.invitationsLoading ? (
          <Empty>Đang tải...</Empty>
        ) : page.invitations.length === 0 ? (
          <Empty>Không có lời mời nào đang chờ.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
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
