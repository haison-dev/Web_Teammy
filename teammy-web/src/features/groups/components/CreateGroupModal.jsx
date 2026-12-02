import Avatar from "@/shared/components/Avatar";
import { CalendarClock, Crown, GraduationCap, Users } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";
import { GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX } from "@/features/groups/hooks/useCreateGroup";

// Hộp thoại tạo nhóm: form bên trái, thẻ xem trước bên phải (cập nhật theo từng ký tự gõ). Logic: useCreateGroup.

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

/** Thẻ xem trước nhóm: tên, mô tả, chỗ trống cho thành viên. */
function GroupPreview({ name, description, maxMembers, majorName, leaderName }) {
  const slots = Math.max(1, Number(maxMembers) || 1);
  return (
    <div className="rounded-3xl bg-sunken p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Xem trước</p>
      <div className="mt-4 rounded-2xl bg-surface p-4 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 font-display font-bold text-white">
            {initials(name)}
          </span>
          <div className="min-w-0">
            <p className={`truncate font-semibold ${name ? "text-ink" : "text-ink-faint"}`}>{name || "Tên nhóm"}</p>
            <p className="truncate text-xs text-ink-faint">{majorName || "Chuyên ngành của bạn"}</p>
          </div>
        </div>
        <p className={`mt-3 line-clamp-3 text-sm leading-6 ${description ? "text-ink-soft" : "text-ink-faint"}`}>
          {description || "Mô tả ngắn về nhóm, định hướng đề tài và kiểu thành viên bạn muốn tìm."}
        </p>
        <div className="mt-4 flex items-center justify-between text-xs text-ink-faint">
          <span className="flex items-center gap-1.5">
            <Users size={14} /> 1/{slots} thành viên
          </span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
            Đang tuyển
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span title={`${leaderName} (trưởng nhóm)`} className="relative">
            <Avatar name={leaderName} size="sm" />
            <Crown size={12} className="absolute -right-1 -top-1 rounded-full bg-amber-400 p-0.5 text-amber-900" />
          </span>
          {Array.from({ length: slots - 1 }, (_, i) => (
            <span key={i} className="h-8 w-8 rounded-full border-2 border-dashed border-line-strong" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CreateGroupModal({ create }) {
  const { form, sizeMin, sizeMax, selectWindow } = create;
  const values = form.values;
  const sizes = Array.from({ length: sizeMax - sizeMin + 1 }, (_, i) => sizeMin + i);
  const closed = selectWindow && !selectWindow.isOpen;

  return (
    <Modal
      open={create.open}
      onClose={create.close}
      size="max-w-4xl"
      title="Tạo nhóm mới"
      description="Bạn sẽ là trưởng nhóm. Có thể sửa tên và mô tả sau."
      guide={GUIDES.createGroup}
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={create.close}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={create.submitting || closed} onClick={create.submit}>
            {create.submitting ? "Đang tạo..." : "Tạo nhóm"}
          </button>
        </>
      }
    >
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_17rem]">
        <form onSubmit={create.submit} noValidate className="space-y-6">
          {selectWindow && (
            <p
              className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${
                closed ? "bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200" : "bg-sunken text-ink-soft"
              }`}
            >
              <CalendarClock size={18} className="mt-0.5 shrink-0" />
              <span>
                {closed ? "Đã ngoài thời gian lập nhóm" : "Thời gian lập nhóm"}: {selectWindow.start.format("DD/MM/YYYY")} –{" "}
                {selectWindow.end.format("DD/MM/YYYY")}
              </span>
            </p>
          )}

          <Field label="Tên nhóm" aside={<CharCounter value={values.name} max={GROUP_NAME_MAX} />} error={form.errors.name}>
            <input autoFocus className="field-input" placeholder="VD: Nhóm Đặt lịch Phòng khám" {...form.bind("name")} />
          </Field>

          <Field
            label={
              <>
                Mô tả <span className="font-normal text-ink-faint">(không bắt buộc)</span>
              </>
            }
            aside={<CharCounter value={values.description} max={GROUP_DESCRIPTION_MAX} />}
            error={form.errors.description}
          >
            <textarea
              rows={4}
              className="field-input"
              placeholder="Định hướng đề tài, công nghệ dự định dùng, kiểu thành viên nhóm cần..."
              {...form.bind("description")}
            />
          </Field>

          <div>
            <p className="text-sm font-semibold text-ink">Số thành viên tối đa</p>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Số thành viên tối đa">
              {sizes.map((n) => {
                const active = Number(values.maxMembers) === n;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => form.setFieldValue("maxMembers", n)}
                    className={`flex h-12 w-14 flex-col items-center justify-center rounded-2xl border text-sm transition-colors ${
                      active ? "border-brand-500 bg-brand-500 font-bold text-white" : "border-line-strong text-ink hover:border-brand-300"
                    }`}
                  >
                    <span className="text-base leading-none">{n}</span>
                    <span className={`mt-0.5 text-[10px] ${active ? "text-white/80" : "text-ink-faint"}`}>người</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-ink-faint">
              {create.policyLoading ? "Đang tải quy định học kỳ..." : `Học kỳ này cho phép nhóm từ ${sizeMin} đến ${sizeMax} người.`}
            </p>
            {form.errors.maxMembers && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{form.errors.maxMembers}</p>}
          </div>

          <div>
            <p className="text-sm font-semibold text-ink">Chuyên ngành</p>
            <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-sunken px-3.5 py-1.5 text-sm text-ink-soft">
              <GraduationCap size={15} />
              {create.majorName || "Theo chuyên ngành của bạn"}
            </p>
          </div>

          {/* Để Enter trong ô nhập cũng gửi được form */}
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>

        <GroupPreview
          name={values.name.trim()}
          description={values.description.trim()}
          maxMembers={values.maxMembers}
          majorName={create.majorName}
          leaderName={create.leaderName}
        />
      </div>
    </Modal>
  );
}
