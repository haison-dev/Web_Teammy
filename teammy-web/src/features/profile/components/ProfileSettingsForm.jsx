import { MIN_PROFILE_SKILLS } from "@/features/profile/hooks/useProfileSettings";
import { ALL_ROLES } from "@/features/profile/utils/skillRoleUtils";
import { SKILL_LEVELS } from "@/features/matching/utils/skillLevels";

// Form chỉnh sửa hồ sơ của mình (tab Cài đặt). Logic: useProfileSettings.

const GENDERS = [
  { value: "male", label: "Nam" },
  { value: "female", label: "Nữ" },
  { value: "other", label: "Khác" },
];

const inputClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200";

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-soft dark:text-ink-faint">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-faint dark:text-ink-faint">{hint}</span>}
    </label>
  );
}

export default function ProfileSettingsForm({ settings: s }) {
  const { values } = s;
  const enough = values.skills.length >= MIN_PROFILE_SKILLS;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        s.save();
      }}
      className="space-y-6"
    >
      <section className="card-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Thông tin cá nhân</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Họ và tên">
            <input className={inputClass} value={values.fullName} onChange={(e) => s.setField("fullName", e.target.value)} required />
          </Field>
          <Field label="Số điện thoại" hint="Chỉ nhập chữ số.">
            <input className={inputClass} inputMode="numeric" value={values.phone} onChange={(e) => s.setField("phone", e.target.value)} />
          </Field>
          <Field label="Giới tính">
            <select className={inputClass} value={values.gender} onChange={(e) => s.setField("gender", e.target.value)}>
              <option value="">Chưa chọn</option>
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vị trí mong muốn" hint="Danh sách theo chuyên ngành của bạn.">
            <select
              className={inputClass}
              value={values.desiredPositionId}
              onChange={(e) => s.setField("desiredPositionId", e.target.value)}
              disabled={s.positionsLoading}
            >
              <option value="">Chưa chọn</option>
              {s.positions.map((p) => (
                <option key={p.positionId ?? p.id} value={p.positionId ?? p.id}>
                  {p.positionName ?? p.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Portfolio">
              <input className={inputClass} type="url" placeholder="https://" value={values.portfolioUrl} onChange={(e) => s.setField("portfolioUrl", e.target.value)} />
            </Field>
          </div>
        </div>
      </section>

      <section className="card-raised p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">Kỹ năng</h2>
          <p className={`text-sm ${enough ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>
            Đã chọn {values.skills.length} (tối thiểu {MIN_PROFILE_SKILLS})
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {["all", ...ALL_ROLES].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => s.setSkillFilter(role)}
              className={`rounded-full border px-3 py-1 text-sm capitalize transition-colors ${
                s.skillFilter === role
                  ? "border-brand-400 bg-brand-500 text-white dark:border-brand-400 dark:bg-brand-500"
                  : "border border-line-strong text-ink-soft hover:bg-sunken dark:text-ink-faint"
              }`}
            >
              {role === "all" ? "Tất cả" : role}
            </button>
          ))}
        </div>

        {s.skillsLoading ? (
          <p className="mt-4 text-sm text-ink-faint">Đang tải kỹ năng...</p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {s.skills.map((skill) => {
              const token = skill.token ?? skill.name ?? skill.skillName;
              const selected = values.skills.includes(token);
              return (
                <li key={skill.skillId ?? skill.id ?? token}>
                  <button
                    type="button"
                    onClick={() => s.toggleSkill(token)}
                    aria-pressed={selected}
                    className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                      selected
                        ? "border-brand-400 bg-brand-50 font-semibold text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-300"
                        : "border border-line-strong text-ink-soft hover:bg-sunken dark:text-ink-faint"
                    }`}
                  >
                    {token}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {values.skills.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="text-sm font-bold text-ink">Mức thành thạo</h3>
            <p className="mt-1 text-xs text-ink-faint">
              Tự đánh giá giúp hệ thống gợi ý bài tuyển và nhóm phù hợp hơn. Kỹ năng chưa đánh giá chỉ được tính một phần điểm.
            </p>
            <ul className="mt-3 grid gap-2 md:grid-cols-2">
              {values.skills.map((token) => (
                <li key={token} className="flex items-center justify-between gap-3 rounded-xl bg-sunken px-3 py-2">
                  <span className="truncate text-sm font-semibold text-ink">{token}</span>
                  <select
                    aria-label={`Mức thành thạo ${token}`}
                    className="max-w-[13rem] rounded-lg border border-line-strong bg-surface px-2 py-1 text-sm text-ink"
                    value={values.skillLevels[token] ?? ""}
                    onChange={(e) => s.setSkillLevel(token, e.target.value)}
                  >
                    <option value="">Chưa đánh giá</option>
                    {SKILL_LEVELS.map((level) => (
                      <option key={level.value} value={level.value}>
                        {level.value} · {level.label}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="flex justify-end gap-3">
        <button type="button" onClick={s.cancel} className="btn-outline px-5 py-2 text-sm">
          Hoàn tác
        </button>
        <button type="submit" disabled={s.saving} className="btn-primary px-5 py-2 text-sm disabled:opacity-60">
          {s.saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
}
