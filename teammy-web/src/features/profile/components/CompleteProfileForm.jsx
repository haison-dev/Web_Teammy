import { useCompleteProfile } from "@/features/profile/hooks/useCompleteProfile";
import { ALL_ROLES } from "@/features/profile/utils/skillRoleUtils";

// Form tạm, đủ để sinh viên hoàn thiện hồ sơ (bắt buộc trước khi vào các trang khác). Logic: useCompleteProfile.
export default function CompleteProfileForm({ open, profileData, onComplete, onClose }) {
  const p = useCompleteProfile({ open, profileData, onComplete, onClose });
  if (!open) return null;
  const warnings = Object.values(p.warnings).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={p.submit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded bg-surface p-4">
        <h2 className="mb-3 font-semibold">Complete your profile</h2>
        <p className="text-sm">Major: {p.majorName}</p>

        <label className="mt-3 flex flex-col text-sm">
          Desired position
          <select className="rounded border px-2 py-1" value={p.formData.desiredPositionId} onChange={(e) => p.setDesiredPosition(e.target.value)}>
            <option value="">—</option>
            {p.positions.map((pos) => (
              <option key={pos.positionId ?? pos.id} value={pos.positionId ?? pos.id}>
                {pos.positionName ?? pos.name}
              </option>
            ))}
          </select>
          {p.errors.desiredPositionId && <span className="text-red-600">{p.errors.desiredPositionId}</span>}
        </label>

        {p.showSecondaryToggle && (
          <div className="mt-3 text-sm">
            I can also work on:{" "}
            {ALL_ROLES.filter((r) => r !== p.primaryRole).map((r) => (
                <label key={r} className="mr-2">
                  <input type="checkbox" checked={p.enabledRoles.includes(r)} onChange={() => p.toggleSecondaryRole(r)} /> {r}
                </label>
              ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-1 text-sm">
          {p.roleButtons.map((r) => (
            <button key={r} type="button" onClick={() => p.setSkillFilter(r)} className={`rounded border px-2 ${p.skillFilter === r ? "bg-gray-900 text-white" : ""}`}>
              {r} ({p.roleCounts[r] ?? 0})
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1 text-sm">
          {p.skills.map((s) => {
            const selected = p.selectedSkills.includes(s.token);
            return (
              <button key={s.token} type="button" onClick={() => (selected ? p.removeSkill(s.token) : p.addSkill(s.token))} className={`rounded border px-2 ${selected ? "bg-gray-900 text-white" : ""}`}>
                {s.token}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm">Selected: {p.selectedSkills.join(", ") || "—"}</p>
        {p.errors.skills && <p className="text-sm text-red-600">{p.errors.skills}</p>}
        {warnings.map((w) => (
          <p key={w} className="text-sm text-orange-600">{w}</p>
        ))}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="rounded border px-3 py-1" onClick={onClose}>Later</button>
          <button type="submit" disabled={p.isSubmitting} className="rounded bg-gray-900 px-3 py-1 text-white disabled:opacity-60">Save</button>
        </div>
      </form>
    </div>
  );
}
