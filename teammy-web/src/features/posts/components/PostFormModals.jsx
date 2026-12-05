import { X } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { useRecruitmentPostForm, MIN_REQUIRED_SKILLS } from "@/features/posts/hooks/useRecruitmentPostForm";
import { useProfilePostForm, useApplyForm } from "@/features/posts/hooks/useProfilePostForms";
import { ALL_ROLES } from "@/features/profile/utils/skillRoleUtils";
import { SKILL_LEVELS, SKILL_WEIGHTS } from "@/features/matching/utils/skillLevels";

// Các hộp thoại của diễn đàn: bài tuyển của nhóm, bài giới thiệu cá nhân, ứng tuyển vào nhóm.
// Logic nằm trong các hook form tương ứng.

function Field({ label, error, children, hint }) {
  return (
    <label className="block text-sm font-medium text-ink-soft dark:text-ink-faint">
      {label}
      {children}
      {hint && !error && <span className="mt-1 block text-xs font-normal text-ink-faint dark:text-ink-faint">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-normal text-rose-600 dark:text-rose-400">{error}</span>}
    </label>
  );
}

const chip = (selected) =>
  `rounded-full border px-3 py-1 text-xs font-medium ${
    selected
      ? "border-ink bg-ink text-canvas"
      : "border-line-strong text-ink-soft hover:border-line-strong dark:text-ink-faint"
  }`;

/** Tạo hoặc sửa bài tuyển thành viên (trưởng nhóm). post có giá trị thì là sửa. */
export function RecruitmentPostModal({ open, post, groupId, onClose, onSaved }) {
  const f = useRecruitmentPostForm({ open, post, defaultGroupId: groupId, onClose, onSaved });
  const positions = f.form.values.position_needed || [];
  const togglePosition = (name) =>
    f.form.setFieldValue("position_needed", positions.includes(name) ? positions.filter((p) => p !== name) : [...positions, name]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="max-w-2xl"
      title={f.mode === "edit" ? "Sửa bài tuyển thành viên" : "Đăng bài tuyển thành viên"}
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={onClose}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={f.isSubmitting} onClick={f.submit}>
            {f.isSubmitting ? "Đang lưu..." : f.mode === "edit" ? "Lưu thay đổi" : "Đăng bài"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {(f.groupName || f.majorName) && (
          <p className="text-sm text-ink-faint dark:text-ink-faint">
            {f.groupName && <span className="font-medium text-ink">{f.groupName}</span>}
            {f.groupName && f.majorName && " · "}
            {f.majorName}
          </p>
        )}

        <Field label="Tiêu đề" error={f.form.errors.title}>
          <input className={INPUT_CLASS} placeholder="VD: Tìm 1 bạn Frontend cho đề tài đặt lịch khám" {...f.form.bind("title")} />
        </Field>

        <Field label="Mô tả" error={f.form.errors.description}>
          <textarea rows={5} className={INPUT_CLASS} placeholder="Giới thiệu đề tài, nhóm đang có gì và cần người như thế nào..." {...f.form.bind("description")} />
        </Field>

        <fieldset>
          <legend className="text-sm font-semibold text-ink">Vị trí cần tuyển</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {f.availablePositions.length === 0 && <span className="text-xs font-normal text-ink-faint">Chưa có danh sách vị trí cho chuyên ngành này.</span>}
            {f.availablePositions.map((pos) => {
              const name = pos.positionName ?? pos.name;
              return (
                <button key={pos.positionId ?? name} type="button" className={chip(positions.includes(name))} onClick={() => togglePosition(name)}>
                  {name}
                </button>
              );
            })}
          </div>
          {f.form.errors.position_needed && <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{f.form.errors.position_needed}</p>}
        </fieldset>

        <Field label="Hạn nhận đơn" error={f.form.errors.expiresAt}>
          <input type="date" className={INPUT_CLASS} {...f.form.bind("expiresAt")} />
        </Field>

        <fieldset>
          <legend className="text-sm font-semibold text-ink">Kỹ năng yêu cầu (tối thiểu {MIN_REQUIRED_SKILLS})</legend>
          {f.selectedSkills.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {f.selectedSkills.map((s) => (
                <span key={s} className="flex items-center gap-1 rounded-full bg-ink py-1 pl-3 pr-1.5 text-xs font-medium text-white dark:bg-surface dark:text-ink">
                  {s}
                  <button type="button" aria-label={`Bỏ ${s}`} onClick={() => f.removeSkill(s)} className="rounded-full p-0.5 hover:bg-white/20">
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {f.selectedSkills.length > 0 && (
            <div className="mt-3 rounded-xl border border-line">
              <p className="border-b border-line px-3 py-2 text-xs text-ink-faint">
                Đặt mức tối thiểu và độ quan trọng của từng kỹ năng để gợi ý đúng người. Kỹ năng bắt buộc: ứng viên thiếu hoặc chưa đạt mức tối thiểu sẽ không được gợi ý.
              </p>
              <ul className="divide-y divide-line">
                {f.selectedSkills.map((token) => {
                  const spec = f.specOf(token);
                  return (
                    <li key={token} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                      <span className="min-w-[5rem] flex-1 truncate font-semibold text-ink">{token}</span>
                      <select aria-label={`Mức tối thiểu ${token}`} className="rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs text-ink"
                        value={spec.minLevel} onChange={(e) => f.setSkillSpec(token, { minLevel: Number(e.target.value) })}>
                        {SKILL_LEVELS.map((level) => <option key={level.value} value={level.value}>Từ cấp {level.value} · {level.label}</option>)}
                      </select>
                      <select aria-label={`Độ quan trọng ${token}`} className="rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs text-ink"
                        value={spec.weight} onChange={(e) => f.setSkillSpec(token, { weight: Number(e.target.value) })}>
                        {SKILL_WEIGHTS.map((weight) => <option key={weight.value} value={weight.value}>Quan trọng: {weight.label}</option>)}
                      </select>
                      <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                        <input type="checkbox" checked={spec.required} onChange={(e) => f.setSkillSpec(token, { required: e.target.checked })} />
                        Bắt buộc
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["all", ...ALL_ROLES].map((r) => (
              <button key={r} type="button" onClick={() => f.setSkillFilter(r)} className={chip(f.skillFilter === r)}>
                {r === "all" ? "Tất cả" : r}
              </button>
            ))}
          </div>
          <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
            {f.suggestedSkills.map((s) => (
              <button
                key={s.token}
                type="button"
                onClick={() => f.addSkill(s.token)}
                className="rounded-full border border-dashed border-line-strong px-2.5 py-0.5 text-xs text-ink-soft hover:border-line-strong hover:text-ink dark:text-ink-faint"
              >
                + {s.token}
              </button>
            ))}
          </div>
          {f.form.errors.required_skills && <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{f.form.errors.required_skills}</p>}
        </fieldset>
      </div>
    </Modal>
  );
}

/** Tạo hoặc sửa bài giới thiệu bản thân (sinh viên chưa có nhóm). */
export function ProfilePostModal({ open, post, currentUserName, onClose, onSaved }) {
  const f = useProfilePostForm({ open, post, currentUserName, onClose, onSaved });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={f.mode === "edit" ? "Sửa bài giới thiệu" : "Giới thiệu bản thân"}
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={onClose}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={f.isSubmitting} onClick={f.submit}>
            {f.isSubmitting ? "Đang lưu..." : f.mode === "edit" ? "Lưu thay đổi" : "Đăng bài"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Tiêu đề" error={f.form.errors.title}>
          <input className={INPUT_CLASS} placeholder="VD: Backend .NET tìm nhóm làm đề tài web" {...f.form.bind("title")} />
        </Field>
        <Field label="Giới thiệu" error={f.form.errors.description}>
          <textarea rows={5} className={INPUT_CLASS} placeholder="Bạn mạnh ở đâu, muốn làm đề tài gì, có thể dành bao nhiêu thời gian..." {...f.form.bind("description")} />
        </Field>
        {f.mode === "create" && f.profileSkills.length > 0 && (
          <div>
            <p className="text-sm font-medium text-ink-soft dark:text-ink-faint">Kỹ năng (lấy từ hồ sơ)</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {f.profileSkills.map((s) => (
                <span key={s} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-ink-soft dark:text-ink-faint">
                  #{s}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Ứng tuyển vào nhóm qua bài tuyển: chọn vị trí và viết lời giới thiệu ngắn. */
export function ApplyModal({ post, loading, onClose, onSubmit }) {
  const open = Boolean(post);
  const f = useApplyForm({ open, post, onSubmit });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Ứng tuyển vào ${post?.groupName || post?.group?.name || "nhóm"}`}
      footer={
        <>
          <button type="button" className={BUTTON_SECONDARY} onClick={onClose}>
            Hủy
          </button>
          <button type="button" className={BUTTON_PRIMARY} disabled={loading} onClick={f.submit}>
            {loading ? "Đang gửi..." : "Gửi đơn"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="text-sm font-medium text-ink-soft dark:text-ink-faint">Vị trí ứng tuyển</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {f.positionOptions.map((p) => (
              <button key={p} type="button" className={chip(f.position === p)} onClick={() => f.setPosition(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <Field label="Lời giới thiệu">
          <textarea
            rows={4}
            className={INPUT_CLASS}
            placeholder="Giới thiệu ngắn về bạn và lý do muốn tham gia nhóm"
            value={f.description}
            onChange={(e) => f.setDescription(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}
