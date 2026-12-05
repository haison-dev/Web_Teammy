import { useEffect, useState } from "react";
import { profileApi } from "@/features/profile/api/profileApi";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

export const MAX_RESEARCH_AREAS = 10;

const fromProfile = (profile) => ({
  fullName: profile.name || "",
  phone: profile.phone || "",
  majorId: profile.majorId || "",
  academicTitle: profile.staff?.academicTitle || "",
  department: profile.staff?.department || "",
  researchAreas: profile.staff?.researchAreas || [],
  bio: profile.staff?.bio || "",
  officeHours: profile.staff?.officeHours || "",
  portfolioUrl: profile.portfolioUrl || "",
});

/**
 * Tab cài đặt hồ sơ của giảng viên / cán bộ: họ tên, điện thoại, học hàm học vị, khoa / bộ môn,
 * chuyên ngành phụ trách, lĩnh vực chuyên môn (tối đa 10), giới thiệu, lịch tiếp sinh viên, trang cá nhân.
 */
export const useStaffProfileSettings = ({ profile, onUpdate, enabled }) => {
  const { majors } = useMajors({ enabled });
  const [values, setValues] = useState(() => fromProfile(profile));
  const [areaInput, setAreaInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValues(fromProfile(profile));
  }, [profile]);

  const setField = (field, value) => setValues((prev) => ({ ...prev, [field]: value }));

  // Thêm lĩnh vực từ ô nhập (Enter hoặc dấu phẩy tách nhiều mục), bỏ trùng.
  const addAreas = (raw = areaInput) => {
    const incoming = raw.split(",").map((a) => a.trim()).filter(Boolean);
    if (!incoming.length) return;
    setValues((prev) => {
      const next = [...prev.researchAreas];
      incoming.forEach((area) => {
        if (next.length < MAX_RESEARCH_AREAS && !next.some((a) => a.toLowerCase() === area.toLowerCase())) next.push(area);
      });
      return { ...prev, researchAreas: next };
    });
    setAreaInput("");
  };

  const removeArea = (area) => setValues((prev) => ({ ...prev, researchAreas: prev.researchAreas.filter((a) => a !== area) }));

  const save = async () => {
    if (!values.fullName.trim()) {
      notify.info("Thiếu họ tên", "Vui lòng nhập họ và tên.");
      return;
    }
    setSaving(true);
    try {
      const res = await profileApi.updateMyStaffProfile({
        displayName: values.fullName.trim(),
        phone: values.phone || null,
        majorId: values.majorId || null,
        academicTitle: values.academicTitle || null,
        department: values.department || null,
        researchAreas: values.researchAreas,
        bio: values.bio || null,
        officeHours: values.officeHours || null,
        portfolioUrl: values.portfolioUrl || null,
      });
      if (res?.data) onUpdate?.(res.data);
      notify.success("Đã lưu hồ sơ");
    } catch (error) {
      notify.error("Không lưu được hồ sơ", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return {
    values,
    setField,
    majors,
    areaInput,
    setAreaInput,
    addAreas,
    removeArea,
    saving,
    save,
    cancel: () => setValues(fromProfile(profile)),
  };
};
