import { FileText, Users } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { GUIDES } from "@/shared/constants/guides";
import { TopicSelectButton } from "@/features/topics/components/TopicCard";

// Hộp thoại của trang Đề tài: chi tiết đề tài và gửi lời mời mentor khi chọn đề tài. Logic: useDiscoverTopics.

const GROUP_STATUS = {
  pending_invitation: "Đang chờ mentor duyệt",
  active: "Đã nhận đề tài",
  recruiting: "Đang tuyển thành viên",
};

export function TopicDetailModal({ detail, tone, selection, hasGroupTopic, canChoose, onClose, onSelect }) {
  const topic = detail.topic;
  const skills = topic?.topicSkills || topic?.skills || [];
  const mentors = topic?.mentorsRaw || topic?.mentors || [];
  const groups = selection?.groups || [];
  const file = topic?.registrationFile;

  return (
    <Modal
      open={detail.open}
      onClose={onClose}
      size="max-w-2xl"
      title="Chi tiết đề tài"
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={onClose}>
            Đóng
          </button>
          {canChoose && selection && <TopicSelectButton selection={selection} hasGroupTopic={hasGroupTopic} onSelect={onSelect} />}
        </>
      }
    >
      {topic && (
        <div className={`space-y-6 ${detail.loading ? "opacity-60" : ""}`}>
          <div>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>{topic.domain || topic.majorName}</span>
            <h3 className="mt-3 font-display text-xl font-bold leading-snug text-ink">{topic.title}</h3>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-ink-soft">{topic.description || "Chưa có mô tả."}</p>
          </div>

          {skills.length > 0 && (
            <section>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Kỹ năng liên quan</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <span key={s} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs text-ink-soft">
                    #{s}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Mentor phụ trách</p>
            {mentors.length === 0 ? (
              <p className="mt-2 text-sm text-ink-faint">Chưa có mentor.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
                {mentors.map((m) => (
                  <li key={m.mentorId || m.mentorEmail} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="font-medium text-ink">{m.mentorName || m.name}</span>
                    <span className="truncate text-ink-faint">{m.mentorEmail}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {groups.length > 0 && (
            <section>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                <Users size={13} /> Nhóm quan tâm
              </p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {groups.map((g) => (
                  <li key={g.groupId} className="flex items-center justify-between gap-3">
                    <span className="text-ink">{g.groupName || g.name}</span>
                    <span className="text-xs text-ink-faint">{GROUP_STATUS[g.status] || g.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {file && (file.url || file.fileUrl) && (
            <a
              href={file.url || file.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-outline inline-flex items-center gap-2 px-4 py-1.5 text-sm"
            >
              <FileText size={15} /> Tệp đăng ký đề tài
            </a>
          )}
        </div>
      )}
    </Modal>
  );
}

export function TopicInviteModal({ invite, onMessage, onClose, onSubmit }) {
  const mentor = (invite.topic?.mentorsRaw || [])[0];
  return (
    <Modal
      open={invite.open}
      onClose={onClose}
      title="Chọn đề tài và mời mentor"
      guide={GUIDES.chooseTopic}
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={onClose}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={invite.loading} onClick={onSubmit}>
            {invite.loading ? "Đang gửi..." : "Gửi lời mời"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-6 text-ink-soft">
          Nhóm của bạn sẽ chọn đề tài <span className="font-semibold text-ink">“{invite.topic?.title}”</span>
          {mentor ? (
            <>
              {" "}và gửi lời mời hướng dẫn tới mentor <span className="font-semibold text-ink">{mentor.mentorName}</span>.
            </>
          ) : (
            "."
          )}
        </p>
        <label className="block text-sm font-semibold text-ink">
          Lời nhắn cho mentor (không bắt buộc)
          <textarea
            rows={4}
            className={INPUT_CLASS}
            placeholder="Giới thiệu ngắn về nhóm và hướng bạn muốn phát triển đề tài"
            value={invite.message}
            onChange={(e) => onMessage(e.target.value)}
          />
        </label>
      </div>
    </Modal>
  );
}
