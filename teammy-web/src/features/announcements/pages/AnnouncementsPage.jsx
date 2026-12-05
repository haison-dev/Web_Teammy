import PageHeader from "@/shared/components/ui/PageHeader";
import Field from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";
import { useAnnouncementsPage } from "@/features/announcements/hooks/useAnnouncementsPage";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

function AnnouncementForm({ page }) {
  const { draft, setField, groupsQuery, groups } = page;
  return (
    <form onSubmit={page.send} className="card-raised p-5">
      <fieldset disabled={page.sending} className="space-y-4">
        <legend className="mb-3 font-display text-lg font-bold">Soạn thông báo</legend>
        {page.chooseGroup ? (
          <Field label="Nhóm nhận">
            <select className="field-input" value={draft.groupId} onChange={(event) => setField("groupId", event.target.value)} required>
              <option value="">{groupsQuery.isLoading ? "Đang tải nhóm…" : "Chọn nhóm hướng dẫn"}</option>
              {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </Field>
        ) : (
          <p className="text-sm text-ink-soft">Người nhận: toàn hệ thống</p>
        )}
        {page.chooseGroup && groupsQuery.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được nhóm hướng dẫn.</p>}
        {page.chooseGroup && groupsQuery.isSuccess && groups.length === 0 && <p className="text-sm text-ink-soft">Bạn chưa có nhóm hướng dẫn để gửi thông báo.</p>}
        <Field label="Tiêu đề">
          <input className="field-input" value={draft.title} onChange={(event) => setField("title", event.target.value)} required />
        </Field>
        <Field label="Nội dung">
          <textarea className="field-input" rows={5} value={draft.content} onChange={(event) => setField("content", event.target.value)} required />
        </Field>
        <button type="submit" className="btn-primary" disabled={!page.canSubmit || page.sending}>
          {page.sending ? "Đang xử lý…" : "Gửi thông báo"}
        </button>
      </fieldset>
    </form>
  );
}

export default function AnnouncementsPage({ scope }) {
  const page = useAnnouncementsPage(scope);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Thông báo" guide={GUIDES.announcements} />
      {page.canSend && <AnnouncementForm page={page} />}
      <section aria-labelledby="received-announcements" className="space-y-3">
        <h2 id="received-announcements" className="font-display text-lg font-bold">Thông báo đã nhận</h2>
        {page.inbox.isLoading && <p role="status" className="text-sm text-ink-soft">Đang tải thông báo…</p>}
        {page.inbox.isError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
            <p>Không tải được thông báo.</p>
            <button type="button" className="btn-outline" onClick={() => page.inbox.refetch()}>Thử lại</button>
          </div>
        )}
        {page.inbox.isSuccess && page.inbox.data.length === 0 && <p className="text-sm text-ink-soft">Bạn chưa nhận được thông báo nào.</p>}
        {page.inbox.data?.map((item) => (
          <article key={item.id} className="card-raised space-y-2 p-5">
            <h3 className="font-semibold">{item.title}</h3>
            <p className="text-xs text-ink-faint">{[item.createdByName, timeAgoFrom(item.publishAt)].filter(Boolean).join(" · ")}</p>
            <p className="whitespace-pre-wrap break-words text-sm text-ink-soft">{item.content}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
