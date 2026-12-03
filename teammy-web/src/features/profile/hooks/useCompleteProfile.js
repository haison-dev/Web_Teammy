import { useEffect, useMemo, useRef, useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { isStaffRole as isStaff } from "@/features/auth/utils/roleUtils";
import { profileApi } from "@/features/profile/api/profileApi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { userQueries } from "@/features/users/api/userQueries";
import { catalogQueries } from "@/features/catalog/api/catalogQueries";
import { profileKeys } from "@/features/profile/api/profileQueries";
import { todoKeys } from "@/features/todos/api/todoQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import {
  ALL_ROLES,
  inferPrimaryRoleFromPositionName,
  normalizeSkillTokens,
  uniq,
  countSkillsByRole,
} from "@/features/profile/utils/skillRoleUtils";

export const MIN_PRIMARY_SKILLS = 2;
const MAX_SECONDARY_ROLES_WARNING_THRESHOLD = 2;

/**
 * Hoàn thiện hồ sơ lần đầu (sinh viên bắt buộc trước khi dùng các trang khác).
 *
 * Luồng: chuyên ngành lấy từ hồ sơ → chọn vị trí mong muốn → suy ra vai trò chính (frontend, backend...)
 * → chọn kỹ năng. Kỹ năng chỉ được chọn trong các vai trò đang bật (vai trò chính + vai trò phụ tự bật thêm);
 * tắt một vai trò thì các kỹ năng thuộc vai trò đó bị bỏ chọn. Cần ít nhất MIN_PRIMARY_SKILLS kỹ năng của vai trò chính.
 * Bật từ 2 vai trò phụ trở lên thì hỏi xác nhận trước khi lưu.
 *
 * Cảnh báo để hiển thị: warnings.{ tooManyRoles, roleToggle, skillNotAllowed, primarySkills }.
 */
export const useCompleteProfile = ({ open, profileData, onComplete, onClose }) => {
  const role = useAuthStore((state) => state.role);
  const isStudent = !isStaff(role);

  const [formData, setFormData] = useState({ displayName: "", phone: "", gender: "", majorId: "", desiredPositionId: "" });
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { majors } = useMajors({ enabled: open });
  const queryClient = useQueryClient();
  // "all" nghĩa là không giới hạn theo vai trò.
  const [primaryRole, setPrimaryRole] = useState("all");
  const [enabledRoles, setEnabledRoles] = useState(["all"]);
  const [skillFilter, setSkillFilter] = useState("all");
  const [errors, setErrors] = useState({});
  const [roleToggleWarning, setRoleToggleWarning] = useState("");
  const [skillNotAllowedWarning, setSkillNotAllowedWarning] = useState("");
  const pruneWarnKeyRef = useRef("");
  const fallbackWarnKeyRef = useRef("");


  useEffect(() => {
    if (!profileData) return;
    setFormData({
      displayName: profileData.displayName || "",
      phone: profileData.phone || "",
      gender: profileData.gender || "",
      majorId: profileData.majorId || "",
      desiredPositionId: profileData.desiredPositionId || "",
    });
    setSelectedSkills(normalizeSkillTokens(profileData.skills));
  }, [profileData]);

  // Vị trí theo chuyên ngành (lưu đệm theo chuyên ngành); vị trí đang chọn không còn hợp lệ thì bỏ.
  const positionsQuery = useQuery({ ...userQueries.positions(formData.majorId), enabled: open && Boolean(formData.majorId) });
  const positions = useMemo(() => (open && formData.majorId ? (positionsQuery.data ?? []) : []), [open, formData.majorId, positionsQuery.data]);
  const isLoadingPositions = positionsQuery.isFetching;
  useEffect(() => {
    if (!positionsQuery.data) return;
    const ids = new Set(positionsQuery.data.map((p) => p.positionId ?? p.id));
    setFormData((prev) => (prev.desiredPositionId && !ids.has(prev.desiredPositionId) ? { ...prev, desiredPositionId: "" } : prev));
  }, [positionsQuery.data]);

  // Kỹ năng theo chuyên ngành.
  const majorName = majors.find((m) => m.majorId === formData.majorId)?.majorName;
  const skillsQuery = useQuery({ ...catalogQueries.skills({ major: majorName }), enabled: Boolean(formData.majorId && majorName) });
  const availableSkills = useMemo(() => (formData.majorId && majorName ? (skillsQuery.data ?? []) : []), [formData.majorId, majorName, skillsQuery.data]);
  const rolesInSkills = useMemo(() => new Set(availableSkills.map((s) => s.role).filter(Boolean)), [availableSkills]);

  // Vị trí → vai trò chính. Danh mục kỹ năng không có vai trò đó thì mở khóa toàn bộ.
  useEffect(() => {
    const reset = () => {
      setPrimaryRole("all");
      setEnabledRoles(["all"]);
      setSkillFilter("all");
    };
    if (!formData.desiredPositionId) {
      reset();
      return;
    }
    const position = positions.find((p) => (p.positionId ?? p.id) === formData.desiredPositionId);
    const inferred = inferPrimaryRoleFromPositionName(position?.positionName ?? position?.name ?? "");
    if (inferred !== "all" && availableSkills.length > 0 && rolesInSkills.size > 0 && !rolesInSkills.has(inferred)) {
      const key = `${formData.desiredPositionId}-${inferred}`;
      if (fallbackWarnKeyRef.current !== key) {
        fallbackWarnKeyRef.current = key;
        notify.info(
          "Thông tin",
          "Vị trí này chưa có bộ kỹ năng theo vai trò tương ứng. Bạn có thể chọn bất kỳ kỹ năng nào.",
        );
      }
      reset();
      return;
    }
    setPrimaryRole(inferred);
    if (inferred === "all") {
      setEnabledRoles(["all"]);
      setSkillFilter("all");
    } else {
      setEnabledRoles(uniq([inferred]));
      setSkillFilter(inferred);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.desiredPositionId, positions, availableSkills, rolesInSkills]);

  // Bộ lọc đang trỏ vào vai trò vừa tắt thì quay về vai trò chính.
  useEffect(() => {
    if (enabledRoles.includes("all") || skillFilter === "all") return;
    if (!enabledRoles.includes(skillFilter)) setSkillFilter(primaryRole !== "all" ? primaryRole : "all");
  }, [enabledRoles, skillFilter, primaryRole]);

  // Tắt vai trò: bỏ chọn các kỹ năng thuộc vai trò đó (kỹ năng không có vai trò thì giữ).
  useEffect(() => {
    if (enabledRoles.includes("all") || selectedSkills.length === 0 || availableSkills.length === 0) return;
    const allowed = new Set(enabledRoles);
    const removed = [];
    const kept = selectedSkills.filter((token) => {
      const skill = availableSkills.find((s) => s.token === token);
      if (!skill?.role || allowed.has(skill.role)) return true;
      removed.push(token);
      return false;
    });
    if (removed.length === 0) return;
    setSelectedSkills(kept);
    const key = `${[...enabledRoles].sort().join(",")}-${removed.sort().join(",")}`;
    if (pruneWarnKeyRef.current !== key) {
      pruneWarnKeyRef.current = key;
      setRoleToggleWarning("Một số kỹ năng đã bị bỏ chọn vì bạn đã tắt vai trò tương ứng.");
    }
  }, [enabledRoles, availableSkills, selectedSkills]);

  const selectedSkillCounts = useMemo(() => countSkillsByRole(selectedSkills, availableSkills), [selectedSkills, availableSkills]);

  const secondaryCount = enabledRoles.filter((r) => r !== primaryRole).length;
  const tooManyRolesWarning =
    formData.desiredPositionId && primaryRole !== "all" && !enabledRoles.includes("all") && secondaryCount >= MAX_SECONDARY_ROLES_WARNING_THRESHOLD
      ? `Bạn đang bật ${secondaryCount} vai trò phụ. Vị trí của bạn là ${primaryRole.toUpperCase()}, hãy chắc chắn bạn có thể đảm nhận các vai trò này.`
      : "";

  const primaryRemaining = MIN_PRIMARY_SKILLS - (selectedSkillCounts[primaryRole] || 0);
  const primarySkillsAlert =
    isStudent && formData.desiredPositionId && primaryRole !== "all" && selectedSkills.length > 0 && primaryRemaining > 0
      ? `Cần thêm ${primaryRemaining} kỹ năng ${primaryRole.toUpperCase()} (tối thiểu ${MIN_PRIMARY_SKILLS} kỹ năng)`
      : "";

  const isSkillAllowed = (skill) => !skill?.role || enabledRoles.includes("all") || enabledRoles.includes(skill.role);

  /** Bật/tắt vai trò phụ (vai trò chính luôn bật). */
  const toggleSecondaryRole = (r) => {
    if (!r || r === primaryRole || primaryRole === "all") return;
    setEnabledRoles((prev) => {
      if (prev.includes("all")) return [primaryRole, r];
      if (prev.includes(r)) return prev.filter((x) => x !== r);
      return uniq([...prev, r]);
    });
  };

  const addSkill = (token) => {
    if (selectedSkills.includes(token)) return;
    const skill = availableSkills.find((s) => s.token === token);
    if (skill && !isSkillAllowed(skill)) {
      setSkillNotAllowedWarning(
        `Kỹ năng này thuộc "${skill.role}". Hãy bật vai trò "${skill.role}" ở phần "Tôi cũng có thể làm việc về" để chọn kỹ năng này.`,
      );
      return;
    }
    setSelectedSkills((prev) => [...prev, token]);
    setErrors((prev) => ({ ...prev, skills: "" }));
    setSkillNotAllowedWarning("");
  };

  const removeSkill = (token) => setSelectedSkills((prev) => prev.filter((s) => s !== token));

  const setDesiredPosition = (value) => {
    setFormData((prev) => ({ ...prev, desiredPositionId: value }));
    setErrors((prev) => ({ ...prev, desiredPositionId: "" }));
  };

  const baseAllowedSkills = useMemo(
    () => (enabledRoles.includes("all") ? availableSkills : availableSkills.filter((s) => !s.role || enabledRoles.includes(s.role))),
    [availableSkills, enabledRoles],
  );
  const filteredSkills = useMemo(
    () => (skillFilter === "all" ? baseAllowedSkills : baseAllowedSkills.filter((s) => s.role === skillFilter)),
    [baseAllowedSkills, skillFilter],
  );

  /** Nút lọc vai trò: "all" rồi tới vai trò chính, sau đó các vai trò đang bật. */
  const roleButtons = useMemo(() => {
    if (enabledRoles.includes("all")) return ["all", ...ALL_ROLES];
    const enabled = new Set(enabledRoles);
    return ["all", ...[primaryRole, ...ALL_ROLES.filter((r) => r !== primaryRole && enabled.has(r))].filter(Boolean)];
  }, [enabledRoles, primaryRole]);

  const roleCounts = useMemo(() => {
    const counts = { all: baseAllowedSkills.length };
    ALL_ROLES.forEach((r) => {
      counts[r] = baseAllowedSkills.filter((s) => s.role === r).length;
    });
    return counts;
  }, [baseAllowedSkills]);

  const validate = () => {
    const next = {};
    if (isStudent && !formData.majorId) next.majorId = "Bắt buộc";
    if (isStudent && !formData.desiredPositionId) next.desiredPositionId = "Vui lòng nhập vị trí mong muốn";
    if (isStudent && selectedSkills.length === 0) next.skills = "Vui lòng chọn ít nhất một kỹ năng để tiếp tục.";
    if (isStudent && formData.desiredPositionId && primaryRole !== "all" && availableSkills.length > 0 && selectedSkills.length > 0) {
      if ((selectedSkillCounts[primaryRole] || 0) < MIN_PRIMARY_SKILLS) {
        next.skills = `Bạn cần chọn ít nhất ${MIN_PRIMARY_SKILLS} kỹ năng thuộc ${primaryRole.toUpperCase()} (theo vị trí bạn đã chọn).`;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (!validate()) return;
    if (
      tooManyRolesWarning &&
      !(await confirm({
        title: "Xác nhận",
        content: `${tooManyRolesWarning}\n\n${"Bạn có chắc chắn muốn tiếp tục?"}`,
        okText: "Tiếp tục",
        cancelText: "Quay lại",
        danger: true,
      }))
    ) {
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = { ...formData, skills: selectedSkills, desiredPositionId: formData.desiredPositionId || null, skillsCompleted: true };
      const res = await profileApi.updateMine(payload);
      notify.success("Thành công", "Cập nhật hồ sơ thành công.");
      // Hồ sơ và việc cần làm ("hoàn thiện hồ sơ") đổi.
      queryClient.invalidateQueries({ queryKey: profileKeys.all() });
      queryClient.invalidateQueries({ queryKey: todoKeys.all() });
      onComplete?.(res?.data ?? payload);
      onClose?.();
    } catch (error) {
      notify.error("Lỗi", getErrorMessage(error) || "Cập nhật hồ sơ thất bại");
    } finally {
      setIsSubmitting(false);
    }
  };

  const major = majors.find((m) => m.majorId === formData.majorId);

  return {
    isStudent,
    formData,
    majorName: major?.majorName || major?.name || formData.majorId || "Chưa xác định",
    positions,
    isLoadingPositions,
    setDesiredPosition,
    primaryRole,
    enabledRoles,
    showSecondaryToggle: isStudent && primaryRole !== "all" && !!formData.desiredPositionId,
    toggleSecondaryRole,
    skillFilter,
    setSkillFilter,
    roleButtons,
    roleCounts,
    skills: filteredSkills,
    selectedSkills,
    selectedSkillCounts,
    isSkillAllowed,
    addSkill,
    removeSkill,
    errors,
    warnings: {
      tooManyRoles: tooManyRolesWarning,
      roleToggle: roleToggleWarning,
      skillNotAllowed: skillNotAllowedWarning,
      primarySkills: primarySkillsAlert,
    },
    isSubmitting,
    submit,
  };
};
