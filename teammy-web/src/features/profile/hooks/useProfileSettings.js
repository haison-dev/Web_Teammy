import { useEffect, useMemo, useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { profileApi } from "@/features/profile/api/profileApi";
import { useQuery } from "@tanstack/react-query";
import { userQueries } from "@/features/users/api/userQueries";
import { catalogQueries } from "@/features/catalog/api/catalogQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

export const MIN_PROFILE_SKILLS = 3;

const toSkillList = (skills) =>
  Array.isArray(skills) ? skills : typeof skills === "string" && skills ? skills.split(",").map((s) => s.trim()).filter(Boolean) : [];

const fromProfile = (profile) => ({
  fullName: profile.name || "",
  phone: profile.phone || "",
  gender: profile.gender || "",
  desiredPositionId: profile.desiredPositionId || "",
  skills: toSkillList(profile.skills),
  skillLevels: { ...(profile.skillLevels || {}) },
  skillsCompleted: Boolean(profile.skillsCompleted),
  portfolioUrl: profile.portfolioUrl || "",
});

/**
 * Tab cài đặt hồ sơ của mình: họ tên, số điện thoại (chỉ chữ số), giới tính, vị trí mong muốn (theo chuyên ngành),
 * kỹ năng (tối thiểu 3, lọc theo vai trò), portfolio. cancel() đưa form về dữ liệu hồ sơ hiện tại.
 */
export const useProfileSettings = ({ profile, onUpdate }) => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const [values, setValues] = useState(() => fromProfile(profile));
  const [saving, setSaving] = useState(false);
  const [skillFilter, setSkillFilter] = useState("all");

  useEffect(() => {
    setValues(fromProfile(profile));
  }, [profile]);

  // Vị trí theo chuyên ngành (lưu đệm); vị trí đã chọn không còn trong danh sách (hoặc tải lỗi) thì bỏ.
  const majorId = profile?.majorId || userInfo?.majorId || profile?.majorID;
  const positionsQuery = useQuery(userQueries.positions(majorId));
  const positions = useMemo(() => (majorId ? (positionsQuery.data ?? []) : []), [majorId, positionsQuery.data]);
  const positionsLoading = positionsQuery.isFetching;
  useEffect(() => {
    if (!majorId || positionsQuery.isError) {
      setValues((prev) => (prev.desiredPositionId ? { ...prev, desiredPositionId: "" } : prev));
      return;
    }
    if (!positionsQuery.data) return;
    const ids = new Set(positionsQuery.data.map((p) => p.positionId ?? p.id));
    setValues((prev) => (prev.desiredPositionId && !ids.has(prev.desiredPositionId) ? { ...prev, desiredPositionId: "" } : prev));
  }, [majorId, positionsQuery.data, positionsQuery.isError]);

  // Kỹ năng theo chuyên ngành (lưu đệm danh mục).
  const majorName = userInfo?.majorName || profile?.major || profile?.majorName;
  const skillsQuery = useQuery(catalogQueries.skills({ pageSize: 100, ...(majorName && { major: majorName }) }));
  const availableSkills = useMemo(() => skillsQuery.data ?? [], [skillsQuery.data]);
  const skillsLoading = skillsQuery.isLoading;

  const filteredSkills = useMemo(
    () => (skillFilter === "all" ? availableSkills : availableSkills.filter((s) => s.role?.toLowerCase() === skillFilter.toLowerCase())),
    [availableSkills, skillFilter],
  );

  const setField = (field, value) =>
    setValues((prev) => ({ ...prev, [field]: field === "phone" ? String(value || "").replace(/\D+/g, "") : value }));

  const toggleSkill = (skill) =>
    setValues((prev) => {
      if (!prev.skills.includes(skill)) return { ...prev, skills: [...prev.skills, skill] };
      // Bỏ chọn kỹ năng thì bỏ luôn cấp độ đã đánh giá.
      const { [skill]: _removed, ...levels } = prev.skillLevels;
      return { ...prev, skills: prev.skills.filter((s) => s !== skill), skillLevels: levels };
    });

  // level rỗng nghĩa là chưa đánh giá.
  const setSkillLevel = (skill, level) =>
    setValues((prev) => {
      const { [skill]: _removed, ...levels } = prev.skillLevels;
      return { ...prev, skillLevels: level ? { ...levels, [skill]: Number(level) } : levels };
    });

  const save = async () => {
    if (values.skills.length < MIN_PROFILE_SKILLS) {
      notify.error("Thiếu kỹ năng", `Vui lòng chọn ít nhất ${MIN_PROFILE_SKILLS} kỹ năng trước khi lưu.`);
      return;
    }
    setSaving(true);
    try {
      const response = await profileApi.updateMine({
        displayName: values.fullName.trim(),
        phone: values.phone.trim(),
        gender: values.gender,
        desiredPositionId: values.desiredPositionId || null,
        skills: values.skills,
        skillLevels: values.skillLevels,
        skillsCompleted: values.skillsCompleted,
        portfolioUrl: values.portfolioUrl.trim(),
      });
      notify.success("Đã lưu hồ sơ");
      if (response?.data) onUpdate?.(response.data);
    } catch (error) {
      notify.error("Error", getErrorMessage(error) || "Không lưu được hồ sơ.");
    } finally {
      setSaving(false);
    }
  };

  return {
    values,
    setField,
    toggleSkill,
    setSkillLevel,
    positions,
    positionsLoading,
    skills: filteredSkills,
    skillsLoading,
    skillFilter,
    setSkillFilter,
    saving,
    save,
    cancel: () => setValues(fromProfile(profile)),
  };
};
