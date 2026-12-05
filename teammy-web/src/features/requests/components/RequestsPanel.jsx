import dayjs from "dayjs";
import { ClipboardList, Plus } from "lucide-react";
import { useRequestsTab } from "@/features/requests/hooks/useRequestsTab";
import { REQUEST_FILTERS, REQUEST_STATUS, canSubmitWork } from "@/features/requests/utils/requestUtils";
import CreateRequestModal from "@/features/requests/components/CreateRequestModal";
import RequestTimeline from "@/features/requests/components/RequestTimeline";
import ReviewModal from "@/features/requests/components/ReviewModal";
import SubmitWorkModal from "@/features/requests/components/SubmitWorkModal";
import Avatar from "@/shared/components/Avatar";
import { Badge, EmptyBlock, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";

// Yêu cầu của mentor cho nhóm: mentor giao việc, nhóm nộp bài, mentor duyệt, lặp đến khi đạt. Logic: useRequestsTab.
export default function RequestsPanel({ groupId, groupDetail, isMentor = false, canSubmit = false }) {
  const p = useRequestsTab({ groupId, isMentor, canSubmit, groupDetail });

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2.5 font-display text-[13px] font-extrabold uppercase tracking-wider text-ink-soft">
          <span className="icon-tile h-8 w-8 bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
            <ClipboardList size={16} />
          </span>
          Yêu cầu của mentor ({p.total})
        </h2>
        {p.canCreate && (
          <button type="button" onClick={p.openCreate} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Giao yêu cầu
          </button>
        )}
      </div>

      <div className="border-b border-line p-4">
        <Toolbar>
          <SearchInput value={p.search} onChange={p.setSearch} placeholder="Tìm yêu cầu..." />
          <SelectFilter value={p.statusFilter} onChange={p.setStatusFilter} options={REQUEST_FILTERS} placeholder="Mọi trạng thái" />
        </Toolbar>
      </div>

      {p.loading ? (
        <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải yêu cầu...</p>
      ) : p.requests.length === 0 ? (
        <EmptyBlock icon={<ClipboardList size={22} />} title="Chưa có yêu cầu nào">
          {p.canCreate ? "Giao yêu cầu đầu tiên, ví dụ viết tài liệu SRS." : "Mentor giao yêu cầu thì sẽ hiện ở đây để nhóm nộp bài."}
        </EmptyBlock>
      ) : (
        <ul className="divide-y divide-line">
          {p.requests.map((item) => {
            const st = REQUEST_STATUS[item.status] ?? REQUEST_STATUS.open;
            const open = p.expandedId === item.requestId;
            const canFinish = item.status !== "approved" && item.status !== "cancelled";
            return (
              <li key={item.requestId} className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <Avatar name={item.mentorName} url={item.mentorAvatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{item.title}</p>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      {item.isOverdue && <Badge tone="rose">Quá hạn</Badge>}
                      {p.canSubmit && canSubmitWork(item.status) && <Badge tone="violet">Cần bạn nộp</Badge>}
                      {p.canReview && item.status === "submitted" && <Badge tone="violet">Cần bạn duyệt</Badge>}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-faint">
                      <span>{item.mentorName}</span>
                      {item.dueAt && <span>Hạn nộp {dayjs(item.dueAt).format("DD/MM/YYYY")}</span>}
                      <span>{item.submissionCount} lần nộp</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {p.canSubmit && canSubmitWork(item.status) && (
                        <button type="button" onClick={() => p.openSubmit(item)} className="btn-primary px-3 py-1.5 text-sm">
                          {item.status === "changes_requested" ? "Nộp lại" : "Nộp bài"}
                        </button>
                      )}
                      {p.canReview && item.status === "submitted" && (
                        <button type="button" onClick={() => p.openReview(item)} className="btn-primary px-3 py-1.5 text-sm">Duyệt bài</button>
                      )}
                      <button type="button" onClick={() => p.toggleExpanded(item.requestId)} className="btn-ghost px-3 py-1.5 text-sm">
                        {open ? "Thu gọn" : "Xem tiến trình"}
                      </button>
                      {p.canReview && canFinish && (
                        <button type="button" onClick={() => p.cancelRequest(item)} className="btn-ghost px-3 py-1.5 text-sm text-rose-600">Hủy yêu cầu</button>
                      )}
                    </div>
                    {open && <RequestTimeline groupId={groupId} request={item} />}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CreateRequestModal open={p.createOpen} groupId={groupId} onClose={p.closeCreate} />
      {p.submitTarget && <SubmitWorkModal groupId={groupId} request={p.submitTarget} onClose={p.closeSubmit} />}
      {p.reviewTarget && <ReviewModal groupId={groupId} request={p.reviewTarget} onClose={p.closeReview} />}
    </section>
  );
}
