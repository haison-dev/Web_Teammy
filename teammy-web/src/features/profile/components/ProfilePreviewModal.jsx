import { Link } from "react-router-dom";
import { Briefcase, ExternalLink, GraduationCap, MessageSquare } from "lucide-react";
import Modal from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { useProfilePreview } from "@/features/profile/hooks/useProfilePreview";

// Xem nhanh hồ sơ một người mà không rời trang: vị trí, chuyên ngành, kỹ năng, lời nhắn (nếu có),
// nút nhắn tin và xem hồ sơ đầy đủ (dưới tên). actions: nút riêng của nơi gọi (vd. Chấp nhận / Từ chối đơn ứng tuyển).
// fallback: thông tin đã có sẵn ({ name, email, avatarUrl }) để hiện ngay trong lúc tải.
export default function ProfilePreviewModal({ userId, open, onClose, fallback = {}, message, actions }) {
  const preview = useProfilePreview(open ? userId : "");
  const p = preview.profile || {};
  const name = p.name || fallback.name || "Người dùng";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hồ sơ"
      // Footer chỉ dành cho nút quyết định của nơi gọi, chia đều chiều ngang; thao tác với người nằm dưới tên.
      footer={actions && <div className="grid w-full grid-cols-2 gap-2">{actions}</div>}
    >
      <div className="flex items-center gap-4">
        <Avatar name={name} url={p.avatarUrl || fallback.avatarUrl} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold text-ink">{name}</p>
          <p className="truncate text-sm text-ink-faint">
            {p.email || fallback.email}
            {p.studentCode ? ` · ${p.studentCode}` : ""}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Link to={preview.messagePath} className="btn-soft px-3.5 py-1.5 text-sm">
              <MessageSquare size={15} /> Nhắn tin
            </Link>
            <Link to={preview.profilePath} className="btn-ghost px-3 py-1.5 text-sm">
              <ExternalLink size={15} /> Xem hồ sơ đầy đủ
            </Link>
          </div>
        </div>
      </div>

      {preview.loading && !preview.profile ? (
        <div className="mt-5 space-y-2" aria-busy="true">
          <span className="block h-4 w-1/2 animate-pulse rounded-full bg-sunken" />
          <span className="block h-4 w-2/3 animate-pulse rounded-full bg-sunken" />
        </div>
      ) : preview.failed ? (
        <p className="mt-5 text-sm text-ink-faint">Không tải được hồ sơ chi tiết.</p>
      ) : (
        <>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-sunken px-4 py-3">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                <Briefcase size={12} /> Vị trí mong muốn
              </dt>
              <dd className="mt-1 text-sm font-semibold text-ink">{p.position || "Chưa chọn"}</dd>
            </div>
            <div className="rounded-2xl bg-sunken px-4 py-3">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                <GraduationCap size={12} /> Chuyên ngành
              </dt>
              <dd className="mt-1 text-sm font-semibold text-ink">{p.major || "—"}</dd>
            </div>
          </dl>

          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-faint">Kỹ năng</p>
          {p.skills?.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.skills.map((s) => (
                <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-ink-faint">Chưa khai báo kỹ năng.</p>
          )}

          {p.portfolioUrl && (
            <a href={p.portfolioUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">
              <ExternalLink size={14} /> Portfolio
            </a>
          )}
        </>
      )}

      {message && (
        <>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-faint">Lời nhắn</p>
          <p className="mt-2 rounded-2xl bg-sunken px-4 py-3 text-sm leading-6 text-ink-soft">{message}</p>
        </>
      )}
    </Modal>
  );
}
