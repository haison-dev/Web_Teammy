import { ChevronDown, ChevronUp, ExternalLink, PackageCheck, Upload } from "lucide-react";
import dayjs from "dayjs";
import DeliverableFileLink from "@/features/deliverables/components/DeliverableFileLink";
import DeliverableSubmitModal from "@/features/deliverables/components/DeliverableSubmitModal";
import { useGroupDeliverables } from "@/features/deliverables/hooks/useGroupDeliverables";
import { REQUIREMENT_KINDS, formatDue } from "@/features/deliverables/utils/deliverableUtils";
import Badge from "@/shared/components/ui/Badge";

const STATE = {
  submitted: { label: "Đã nộp", tone: "green" },
  overdue: { label: "Quá hạn", tone: "rose" },
  pending: { label: "Chưa nộp", tone: "neutral" },
};

// Tab "Sản phẩm" của nhóm: yêu cầu nộp theo mốc do moderator đặt, trưởng nhóm nộp. Logic: useGroupDeliverables.
export default function GroupDeliverablesPanel({ groupId }) {
  const p = useGroupDeliverables(groupId);

  return (
    <section className="card-raised overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2.5 font-display text-[13px] font-extrabold uppercase tracking-wider text-ink-soft">
          <span className="icon-tile h-8 w-8 bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200"><PackageCheck size={16} /></span>
          Sản phẩm theo mốc ({p.total})
        </h2>
      </div>
      {p.loading && <p className="px-5 py-10 text-center text-sm text-ink-faint" role="status">Đang tải sản phẩm…</p>}
      {p.error && <p className="px-5 py-6 text-sm text-rose-700 dark:text-rose-300" role="alert">{p.error}</p>}
      {!p.loading && !p.error && p.total === 0 && <p className="px-5 py-10 text-center text-sm text-ink-faint">Nhà trường chưa đặt yêu cầu nộp nào.</p>}

      <div className="divide-y divide-line">
        {p.milestones.map((milestone) => (
          <div key={milestone.milestoneId} className="space-y-3 p-5">
            <h3 className="font-display text-[15px] font-bold text-ink">{milestone.name}</h3>
            {milestone.items.map((item) => {
              const state = STATE[item.state];
              const latest = item.submissions[0];
              const open = p.expandedId === item.requirementId;
              return (
                <div key={item.requirementId} className="rounded-xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{item.name}</p>
                    <Badge tone={state.tone}>{state.label}</Badge>
                    {latest?.isLate && <Badge tone="amber">Trễ hạn</Badge>}
                    <Badge>{REQUIREMENT_KINDS[item.kind].label}</Badge>
                    <span className="text-xs text-ink-faint">Hạn {formatDue(item.dueUtc)}</span>
                    {item.submittable && (
                      <button type="button" className="btn-primary ml-auto px-3 py-1.5 text-sm" onClick={() => p.openSubmit(item)}>
                        <Upload size={14} /> {latest ? "Nộp phiên bản mới" : "Nộp"}
                      </button>
                    )}
                  </div>
                  {item.description && <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{item.description}</p>}
                  {latest && (
                    <button type="button" className="btn-ghost mt-2 px-2 py-1 text-xs" onClick={() => p.toggleExpanded(item.requirementId)} aria-expanded={open}>
                      {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Phiên bản đã nộp (v{latest.version})
                    </button>
                  )}
                  {open && (
                    <ul className="mt-2 space-y-3">
                      {item.submissions.map((s) => (
                        <li key={s.submissionId} className="rounded-lg bg-sunken p-3">
                          <p className="text-sm font-semibold text-ink">
                            v{s.version} · {s.submittedByName}
                            <span className="ml-2 text-xs font-normal text-ink-faint">{dayjs(s.submittedAt).format("DD/MM/YYYY HH:mm")}</span>
                            {s.isLate && <Badge tone="amber" className="ml-2">Trễ hạn</Badge>}
                          </p>
                          {s.note && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{s.note}</p>}
                          <ul className="mt-1.5 space-y-1">
                            {s.linkUrl && (
                              <li>
                                <a href={s.linkUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                                  <ExternalLink size={14} className="shrink-0" /> {s.linkUrl}
                                </a>
                              </li>
                            )}
                            {s.files.map((file) => <li key={file.fileId}><DeliverableFileLink groupId={groupId} file={file} /></li>)}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {p.submitTarget && <DeliverableSubmitModal groupId={groupId} requirement={p.submitTarget} onClose={p.closeSubmit} />}
    </section>
  );
}
