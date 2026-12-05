import { BookOpen, Download, GraduationCap, UsersRound } from "lucide-react";
import { useMentorTopics } from "@/features/topics/hooks/useMentorTopics";
import Modal from "@/shared/components/Modal";
import { AdminPage, Badge, EmptyBlock, Panel, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { GUIDES } from "@/shared/constants/guides";

// Đề tài của mentor: lọc theo học kỳ, chuyên ngành, trạng thái; xem chi tiết. Logic: useMentorTopics.

const STATUS = {
  open: { label: "Đang mở", tone: "emerald" },
  closed: { label: "Đã đóng", tone: "slate" },
  block: { label: "Bị khóa", tone: "amber" },
};
const statusOf = (s) => {
  const n = String(s || "").toLowerCase();
  return STATUS[n.includes("block") ? "block" : n.includes("close") ? "closed" : "open"];
};

function TopicModal({ p }) {
  const t = p.detail.topic;
  const file = t?.registrationFile;
  return (
    <Modal open={p.detail.open} onClose={p.closeDetail} title="Chi tiết đề tài" size="max-w-xl">
      {p.detail.loading && <p className="mb-3 text-sm text-ink-faint">Đang tải...</p>}
      {t && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold text-ink">{t.title}</h3>
            <Badge tone={statusOf(t.status).tone}>{statusOf(t.status).label}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {t.majorName && (
              <Badge tone="emerald">
                <GraduationCap size={12} /> {t.majorName}
              </Badge>
            )}
            {t.semesterLabel && <Badge tone="blue">{t.semesterLabel}</Badge>}
          </div>
          <p className="whitespace-pre-line text-sm leading-6 text-ink-soft dark:text-ink-faint">{t.description || "Chưa có mô tả."}</p>
          {t.topicSkills?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {t.topicSkills.map((s) => (
                <Badge key={s} tone="amber">
                  {s}
                </Badge>
              ))}
            </div>
          )}
          {t.groups?.length > 0 && (
            <p className="flex items-center gap-2 text-sm text-ink-soft dark:text-ink-faint">
              <UsersRound size={15} className="text-violet-600" /> Nhóm đã nhận: {t.groups.map((g) => g.groupName || g.name).join(", ")}
            </p>
          )}
          {file?.url && (
            <a href={file.url} target="_blank" rel="noreferrer" className="btn-outline inline-flex px-4 py-2 text-sm">
              <Download size={15} /> {file.name || "Tệp đăng ký"}
            </a>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function MentorTopicsPage() {
  const p = useMentorTopics();

  return (
    <AdminPage guide={GUIDES.mentorTopics} tone="violet" icon={<BookOpen size={22} />} title="Đề tài của tôi" description="Các đề tài bạn phụ trách.">
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={(v) => p.setFilter("search", v)} placeholder="Tìm đề tài, kỹ năng..." />
        <SelectFilter
          value={p.filters.semesterId === "all" ? "" : p.filters.semesterId}
          onChange={(v) => p.setFilter("semesterId", v || "all")}
          options={p.semesterOptions.map((o) => ({ value: o.id, label: o.label }))}
          placeholder="Mọi học kỳ"
        />
        <SelectFilter
          value={p.filters.majorId === "all" ? "" : p.filters.majorId}
          onChange={(v) => p.setFilter("majorId", v || "all")}
          options={p.majorOptions.map((o) => ({ value: o.id, label: o.label }))}
          placeholder="Mọi chuyên ngành"
        />
        <SelectFilter
          value={p.filters.status === "all" ? "" : p.filters.status}
          onChange={(v) => p.setFilter("status", v || "all")}
          options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
          placeholder="Mọi trạng thái"
        />
      </Toolbar>

      {p.loading ? (
        <p className="py-14 text-center text-sm text-ink-faint">Đang tải đề tài...</p>
      ) : p.topics.length === 0 ? (
        <Panel tone="violet" padded={false}>
          <EmptyBlock icon={<BookOpen size={22} />} title="Không có đề tài phù hợp" />
        </Panel>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {p.topics.map((t) => (
            <button key={t.topicId} type="button" onClick={() => p.openDetail(t)} className="card-raised flex flex-col p-5 text-left transition hover:border-violet-400 hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <h3 className="line-clamp-2 font-display text-lg font-bold text-ink">{t.title}</h3>
                <Badge tone={statusOf(t.status).tone}>{statusOf(t.status).label}</Badge>
              </div>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink-faint dark:text-ink-faint">{t.description || "Chưa có mô tả."}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.majorName && <Badge tone="emerald">{t.majorName}</Badge>}
                {t.semesterLabel && <Badge tone="blue">{t.semesterLabel}</Badge>}
                {t.groups?.length > 0 && <Badge tone="violet">{t.groups.length} nhóm</Badge>}
              </div>
            </button>
          ))}
        </div>
      )}

      <TopicModal p={p} />
    </AdminPage>
  );
}
