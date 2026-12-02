import { CalendarClock, Crown, GraduationCap, Info, Users } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX } from "@/features/groups/hooks/useCreateGroup";

// Hộp thoại tạo nhóm: form bên trái, thẻ xem trước nhóm bên phải (cập nhật theo từng ký tự gõ). Logic: useCreateGroup.

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function Counter({ value, max }) {
  const length = String(value || "").length;
  return (
    <span className={`text-xs font-normal ${length > max ? "text-rose-600 dark:text-rose-400" : "text-slate-400 dark:text-slate-500"}`}>
      {length}/{max}
    </span>
  );
}

/** Thẻ xem trước nhóm: tên, mô tả, chỗ trống cho thành viên. */
function GroupPreview({ name, description, maxMembers, majorName, leaderName }) {
  const slots = Math.max(1, Number(maxMembers) || 1);
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-950">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Xem trước</p>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 font-display text-lg font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {initials(name)}
        </span>
        <div className="min-w-0">
          <p className={`truncate font-semibold ${name ? "text-slate-900 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}>
            {name || "Tên nhóm"}
          </p>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">{majorName || "Chuyên ngành của bạn"}</p>
        </div>
      </div>

      <p className={`mt-4 line-clamp-4 text-sm leading-6 ${description ? "text-slate-700 dark:text-slate-300" : "text-slate-400 dark:text-slate-500"}`}>
        {description || "Mô tả ngắn về nhóm, định hướng đề tài và kiểu thành viên bạn muốn tìm."}
      </p>

      <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Users size={14} /> 1/{slots} thành viên
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
            Đang tuyển
          </span>
        </div>
        {/* Trưởng nhóm + các chỗ trống */}
        <div className="mt-3 flex flex-wrap gap-2">
          <span
            title={`${leaderName} (trưởng nhóm)`}
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
          >
            {initials(leaderName)}
            <Crown size={12} className="absolute -right-1 -top-1 rounded-full bg-amber-400 p-0.5 text-amber-900" />
          </span>
          {Array.from({ length: slots - 1 }, (_, i) => (
            <span key={i} className="h-9 w-9 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-700" />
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
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem]">
        <form onSubmit={create.submit} noValidate className="space-y-6">
          {/* Thời gian lập nhóm */}
          {selectWindow && (
            <div
              className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
                closed
                  ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
                  : "border-slate-200 bg-stone-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
              }`}
            >
              <CalendarClock size={18} className="mt-0.5 shrink-0" />
              <span>
                {closed ? "Đã ngoài thời gian lập nhóm" : "Thời gian lập nhóm"}: {selectWindow.start.format("DD/MM/YYYY")} –{" "}
                {selectWindow.end.format("DD/MM/YYYY")}
              </span>
            </div>
          )}

          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            <span className="flex items-center justify-between">
              Tên nhóm <Counter value={values.name} max={GROUP_NAME_MAX} />
            </span>
            <input autoFocus className={INPUT_CLASS} placeholder="VD: Nhóm Đặt lịch Phòng khám" {...form.bind("name")} />
            {form.errors.name && <span className="mt-1 block text-xs font-normal text-rose-600 dark:text-rose-400">{form.errors.name}</span>}
          </label>

          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            <span className="flex items-center justify-between">
              <span>
                Mô tả <span className="font-normal text-slate-400">(không bắt buộc)</span>
              </span>
              <Counter value={values.description} max={GROUP_DESCRIPTION_MAX} />
            </span>
            <textarea
              rows={4}
              className={INPUT_CLASS}
              placeholder="Định hướng đề tài, công nghệ dự định dùng, kiểu thành viên nhóm cần..."
              {...form.bind("description")}
            />
            {form.errors.description && (
              <span className="mt-1 block text-xs font-normal text-rose-600 dark:text-rose-400">{form.errors.description}</span>
            )}
          </label>

          <div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Số thành viên tối đa</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {sizes.map((n) => {
                const active = Number(values.maxMembers) === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => form.setFieldValue("maxMembers", n)}
                    className={`flex h-12 w-16 flex-col items-center justify-center rounded-2xl border text-sm transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 font-semibold text-white dark:border-white dark:bg-white dark:text-slate-900"
                        : "border-slate-300 text-slate-700 hover:border-slate-500 dark:border-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <span className="text-base leading-none">{n}</span>
                    <span className={`mt-0.5 text-[10px] ${active ? "opacity-80" : "text-slate-400"}`}>người</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {create.policyLoading ? "Đang tải quy định học kỳ..." : `Học kỳ này cho phép nhóm từ ${sizeMin} đến ${sizeMax} người.`}
            </p>
            {form.errors.maxMembers && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{form.errors.maxMembers}</p>}
          </div>

          <div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Chuyên ngành</p>
            <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300">
              <GraduationCap size={15} />
              {create.majorName || "Theo chuyên ngành của bạn"}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Nhóm lấy chuyên ngành của người tạo, không đổi được.</p>
          </div>

          {/* Để Enter trong ô nhập cũng gửi được form */}
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>

        <div className="space-y-4">
          <GroupPreview
            name={values.name.trim()}
            description={values.description.trim()}
            maxMembers={values.maxMembers}
            majorName={create.majorName}
            leaderName={create.leaderName}
          />
          <ul className="space-y-2.5 rounded-3xl border border-slate-200 p-5 text-sm leading-6 text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <li className="flex gap-2.5">
              <Crown size={16} className="mt-1 shrink-0 text-amber-600 dark:text-amber-400" />
              Bạn sẽ là trưởng nhóm: duyệt đơn ứng tuyển, mời thành viên và chọn đề tài.
            </li>
            <li className="flex gap-2.5">
              <Info size={16} className="mt-1 shrink-0 text-slate-400" />
              Bài giới thiệu cá nhân của bạn trên diễn đàn sẽ được gỡ sau khi tạo nhóm.
            </li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
