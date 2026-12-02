import { useState } from "react";
import { Download, Paperclip, Pencil, Send, Trash2, X } from "lucide-react";
import { useAuthStore } from "@/features/auth/store/authStore";
import Modal from "@/shared/components/Modal";
import { useTaskDetail, formatFileSize } from "@/features/workspace/hooks/useTaskDetail";
import { Avatar, PriorityBadge } from "@/features/workspace/components/WorkspaceBits";
import { taskKey } from "@/features/workspace/utils/workspaceUi";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Chi tiết một công việc, hai cột như Jira: nội dung (tiêu đề, mô tả, tệp, bình luận) và bảng thông tin (trạng thái, ưu tiên, người thực hiện, hạn).
// Logic: useTaskDetail. Sửa tiêu đề/mô tả được lưu khi rời ô nhập.

const FIELD = "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200 disabled:bg-sunken";
const LABEL = "mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-ink-faint dark:text-ink-faint";

const memberId = (m) => m?.id || m?.userId || m?.email;
const memberName = (m) => m?.displayName || m?.name || m?.email || "";

function Body({ page, task, readOnly }) {
  const { board } = page;
  const currentUserId = useAuthStore((state) => state.userInfo?.userId);
  const d = useTaskDetail({
    task,
    members: board.groupMembers || [],
    groupDetail: null,
    columnMeta: board.columnMeta,
    groupId: page.groupId,
    board: page.listView && page.boardView === "list" ? page.listView.boardWithListSync : board,
    onClose: () => board.setSelectedTask(null),
    readOnly,
  });
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const selectedIds = new Set((d.form.assignees || []).map(memberId));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      {/* Nội dung */}
      <div className="min-w-0 space-y-6">
        <div>
          <p className="mb-1 text-xs font-bold tracking-wide text-ink-faint">{taskKey(task.id)}</p>
          <input
            className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-display text-2xl font-bold text-ink outline-none hover:border-line-strong focus:border-brand-400 dark:hover:border-line-strong"
            value={d.form.title}
            disabled={readOnly}
            onChange={(e) => d.setField("title", e.target.value)}
            onBlur={() => d.saveField("title")}
            aria-label="Tiêu đề"
          />
        </div>

        <div>
          <label className={LABEL} htmlFor="task-desc">
            Mô tả
          </label>
          <textarea
            id="task-desc"
            rows={5}
            className={FIELD}
            placeholder="Thêmô tả cho công việc..."
            value={d.form.description}
            disabled={readOnly}
            onChange={(e) => d.setField("description", e.target.value)}
            onBlur={() => d.saveField("description")}
          />
        </div>

        {/* Tệp đính kèm */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className={`${LABEL} mb-0 flex items-center gap-1.5`}>
              <Paperclip size={13} /> Tệp đính kèm ({d.files.length})
            </p>
            {!readOnly && (
              <label className="btn-outline cursor-pointer px-3 py-1 text-xs">
                {d.uploadingFile ? "Đang tải..." : "Tải tệp lên"}
                <input type="file" multiple hidden onChange={(e) => d.uploadFiles(e.target.files)} />
              </label>
            )}
          </div>
          {d.loadingFiles ? (
            <p className="text-sm text-ink-faint">Đang tải...</p>
          ) : d.files.length === 0 ? (
            <p className="text-sm text-ink-faint">Chưa có tệp nào.</p>
          ) : (
            <ul className="space-y-1.5">
              {d.files.map((file) => (
                <li key={file.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm">
                  <Paperclip size={15} className="shrink-0 text-brand-700" />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{file.name || file.fileName}</span>
                  {file.size ? <span className="text-xs text-ink-faint">{formatFileSize(file.size)}</span> : null}
                  {file.url && (
                    <a href={file.url} target="_blank" rel="noreferrer" aria-label="Tải xuống" className="text-ink-faint hover:text-brand-700">
                      <Download size={15} />
                    </a>
                  )}
                  {!readOnly && (
                    <button type="button" onClick={() => d.deleteFile(file.id)} aria-label="Xóa tệp" className="text-ink-faint hover:text-rose-600">
                      <X size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Bình luận */}
        <div>
          <p className={LABEL}>Bình luận ({d.comments.length})</p>
          {!readOnly && (
            <div className="mb-4 flex gap-2">
              <textarea
                rows={2}
                className={`${FIELD} resize-none`}
                placeholder="Viết bình luận..."
                value={d.commentText}
                onChange={(e) => d.setCommentText(e.target.value)}
              />
              <button type="button" onClick={d.addComment} disabled={!d.commentText.trim()} className="btn-primary h-10 w-10 shrink-0 self-end p-0" aria-label="Gửi bình luận">
                <Send size={16} />
              </button>
            </div>
          )}
          {d.commentLoading && d.comments.length === 0 && <p className="text-sm text-ink-faint">Đang tải bình luận...</p>}
          <ul className="space-y-4">
            {d.comments.map((c) => {
              const author = d.getCommentAuthor(c);
              const editing = d.editingCommentId === c.id;
              return (
                <li key={c.id} className="flex gap-3">
                  <Avatar name={author.displayName} url={author.avatarUrl} size="h-8 w-8" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold text-ink">{author.displayName}</span>
                      <span className="ml-2 text-xs text-ink-faint">{timeAgoFrom(c.createdAt)}</span>
                    </p>
                    {editing ? (
                      <div className="mt-1 space-y-2">
                        <textarea rows={2} className={FIELD} value={d.editingContent} onChange={(e) => d.setEditingContent(e.target.value)} />
                        <div className="flex gap-2">
                          <button type="button" onClick={d.saveEditComment} className="btn-primary px-3 py-1 text-xs">
                            Lưu
                          </button>
                          <button type="button" onClick={d.cancelEditComment} className="btn-outline px-3 py-1 text-xs">
                            Hủy
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-0.5 whitespace-pre-line text-sm leading-6 text-ink-soft dark:text-ink-faint">{c.content}</p>
                    )}
                    {!readOnly && !editing && c.userId && c.userId === currentUserId && (
                      <p className="mt-1 flex gap-3 text-xs font-semibold text-ink-faint">
                        <button type="button" onClick={() => d.startEditComment(c)} className="flex items-center gap-1 hover:text-brand-700">
                          <Pencil size={11} /> Sửa
                        </button>
                        <button type="button" onClick={() => d.deleteComment(c.id)} className="flex items-center gap-1 hover:text-rose-600">
                          <Trash2 size={11} /> Xóa
                        </button>
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Bảng thông tin */}
      <aside className="space-y-5 rounded-2xl border border-line bg-sunken p-4">
        <div>
          <label className={LABEL} htmlFor="task-status">
            Trạng thái
          </label>
          <select id="task-status" className={FIELD} value={d.form.status} disabled={readOnly} onChange={(e) => d.changeStatus(e.target.value)}>
            {Object.entries(board.columnMeta || {}).map(([id, meta]) => (
              <option key={id} value={id}>
                {meta.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL} htmlFor="task-priority">
            Độ ưu tiên
          </label>
          <select id="task-priority" className={FIELD} value={d.form.priority || ""} disabled={readOnly} onChange={(e) => d.changePriority(e.target.value)}>
            <option value="">Chưa đặt</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>
          {d.form.priority && (
            <span className="mt-2 inline-block">
              <PriorityBadge priority={d.form.priority} showLabel />
            </span>
          )}
        </div>

        <div>
          <label className={LABEL} htmlFor="task-due">
            Hạn hoàn thành
          </label>
          <input id="task-due" type="date" className={FIELD} value={d.form.dueDate} disabled={readOnly} onChange={(e) => d.changeDueDate(e.target.value)} />
        </div>

        <div>
          <p className={LABEL}>Người thực hiện</p>
          <ul className="space-y-1">
            {d.assignableMembers.map((m) => {
              const selected = selectedIds.has(memberId(m));
              return (
                <li key={memberId(m)}>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => d.toggleAssignee(m)}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm ${
                      selected ? "bg-brand-100 font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "text-ink-soft hover:bg-sunken dark:text-ink-faint"
                    }`}
                  >
                    <Avatar name={memberName(m)} url={m.avatarUrl} size="h-6 w-6" />
                    <span className="truncate">{memberName(m)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!readOnly && (
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={d.saveAssignees} className="btn-primary flex-1 px-3 py-1.5 text-xs">
                Lưu người thực hiện
              </button>
              <button type="button" onClick={d.clearAssignees} className="btn-outline px-3 py-1.5 text-xs">
                Bỏ hết
              </button>
            </div>
          )}
        </div>

        {!readOnly && (
          <div className="border-t border-line pt-4">
            {deleting ? (
              <div className="space-y-2">
                <p className="text-xs text-ink-faint">Gõ &quot;delete&quot; để xác nhận xóa.</p>
                <input className={FIELD} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="delete" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => d.deleteTask(typed)} className="btn-danger flex-1 px-3 py-1.5 text-xs">
                    Xóa công việc
                  </button>
                  <button type="button" onClick={() => setDeleting(false)} className="btn-outline px-3 py-1.5 text-xs">
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setDeleting(true)} className="flex items-center gap-1.5 text-sm font-semibold text-rose-600 hover:underline">
                <Trash2 size={14} /> Xóa công việc
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

export default function TaskDetailModal({ page, readOnly = false }) {
  const task = page.board.selectedTask;
  return (
    <Modal open={Boolean(task)} onClose={() => page.board.setSelectedTask(null)} title="Chi tiết công việc" size="max-w-5xl">
      {task && <Body key={task.id} page={page} task={task} readOnly={readOnly} />}
    </Modal>
  );
}
