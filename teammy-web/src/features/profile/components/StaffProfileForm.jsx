import { X } from "lucide-react";
import { ACADEMIC_TITLES } from "@/features/profile/utils/staffProfile";
import { MAX_RESEARCH_AREAS } from "@/features/profile/hooks/useStaffProfileSettings";

// Form hồ sơ giảng viên / cán bộ (tab Cài đặt của mentor, điều phối viên, quản trị viên). Logic: useStaffProfileSettings.

const inputClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200";

function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold text-ink-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-faint">{hint}</span>}
    </label>
  );
}

export default function StaffProfileForm({ settings: s }) {
  const { values } = s;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        s.save();
      }}
      className="space-y-6"
    >
      <section className="card-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Thông tin công tác</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-[10rem_minmax(0,1fr)]">
          <Field label="Học hàm, học vị">
            <select className={inputClass} value={values.academicTitle} onChange={(e) => s.setField("academicTitle", e.target.value)}>
              <option value="">Không ghi</option>
              {ACADEMIC_TITLES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Họ và tên">
            <input className={inputClass} value={values.fullName} onChange={(e) => s.setField("fullName", e.target.value)} required />
          </Field>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Khoa / bộ môn" hint="Ví dụ: Bộ môn Kỹ thuật phần mềm, Khoa CNTT.">
            <input className={inputClass} maxLength={200} value={values.department} onChange={(e) => s.setField("department", e.target.value)} />
          </Field>
          <Field label="Chuyên ngành phụ trách">
            <select className={inputClass} value={values.majorId} onChange={(e) => s.setField("majorId", e.target.value)}>
              <option value="">Chưa chọn</option>
              {s.majors.map((m) => (
                <option key={m.majorId} value={m.majorId}>
                  {m.majorName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Lịch tiếp sinh viên" hint="Ví dụ: Thứ 3, 14h–16h, phòng A2.05.">
            <input className={inputClass} maxLength={300} value={values.officeHours} onChange={(e) => s.setField("officeHours", e.target.value)} />
          </Field>
          <Field label="Số điện thoại">
            <input className={inputClass} inputMode="tel" value={values.phone} onChange={(e) => s.setField("phone", e.target.value)} />
          </Field>
          <Field label="Trang cá nhân" hint="Trang giảng viên, Google Scholar, LinkedIn..." className="md:col-span-2">
            <input className={inputClass} type="url" placeholder="https://" value={values.portfolioUrl} onChange={(e) => s.setField("portfolioUrl", e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="card-raised p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">Lĩnh vực chuyên môn</h2>
          <span className="text-sm text-ink-faint">
            {values.researchAreas.length}/{MAX_RESEARCH_AREAS}
          </span>
        </div>
        <p className="mt-1 text-sm text-ink-faint">Sinh viên tìm mentor theo các lĩnh vực này. Nhấn Enter hoặc dùng dấu phẩy để thêm nhiều mục.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {values.researchAreas.map((area) => (
            <span key={area} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1.5 text-sm font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
              {area}
              <button type="button" onClick={() => s.removeArea(area)} className="rounded-full p-0.5 hover:bg-brand-100 dark:hover:bg-brand-500/25" aria-label={`Bỏ ${area}`}>
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
        {values.researchAreas.length < MAX_RESEARCH_AREAS && (
          <input
            className={`${inputClass} mt-3`}
            placeholder="Ví dụ: Trí tuệ nhân tạo, Phát triển web, IoT"
            value={s.areaInput}
            onChange={(e) => s.setAreaInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                s.addAreas();
              }
            }}
            onBlur={() => s.addAreas()}
          />
        )}
      </section>

      <section className="card-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Giới thiệu</h2>
        <textarea
          className={`${inputClass} mt-3 min-h-32`}
          maxLength={2000}
          placeholder="Hướng nghiên cứu, kinh nghiệm hướng dẫn, kiểu đề tài thầy/cô muốn nhận..."
          value={values.bio}
          onChange={(e) => s.setField("bio", e.target.value)}
        />
        <p className="mt-1 text-right text-xs text-ink-faint">{values.bio.length}/2000</p>
      </section>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={s.cancel} className="btn-ghost px-4 py-2 text-sm">
          Hoàn tác
        </button>
        <button type="submit" disabled={s.saving} className="btn-primary px-5 py-2 text-sm">
          {s.saving ? "Đang lưu..." : "Lưu hồ sơ"}
        </button>
      </div>
    </form>
  );
}
