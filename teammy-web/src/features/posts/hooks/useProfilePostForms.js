import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { authApi } from "@/features/auth/api/authApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";
import logger from "@/shared/utils/logger";

/**
 * Form tạo hoặc sửa bài giới thiệu bản thân. Có `post` thì là sửa (chỉ sửa tiêu đề và mô tả).
 * Khi tạo: tên và kỹ năng lấy từ hồ sơ hiện tại (chỉ đọc), kỹ năng gửi kèm dạng CSV.
 */
export const useProfilePostForm = ({ open, post, currentUserName = "", onClose, onSaved }) => {
  const { t } = useTranslation();
  const isEdit = Boolean(post);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [profile, setProfile] = useState({ name: currentUserName, skills: [] });
  const form = useFormState({
    initialValues: { title: "", description: "" },
    rules: {
      title: [{ required: true, message: t("pleaseEnterTitle") || "Please enter title" }],
      description: [{ required: true, message: t("pleaseEnterDescription") || "Please enter description" }],
    },
  });

  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      form.resetFields({ title: post.title || "", description: post.description || "" });
      return;
    }
    authApi
      .getMe()
      .then((res) => setProfile({ name: res.data.displayName || currentUserName, skills: res.data.skills || [] }))
      .catch((error) => {
        logger.error("Failed to fetch user info:", error);
        setProfile({ name: currentUserName, skills: [] });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, post, currentUserName]);

  const submit = async () => {
    setIsSubmitting(true);
    try {
      const { title, description } = await form.validateFields();
      if (isEdit) {
        await profilePostApi.update(post.id, { title, description });
        notify.success(t("updateProfilePostSuccess") || "Profile post updated");
      } else {
        const skills = Array.isArray(profile.skills) ? profile.skills.join(",") : String(profile.skills || "");
        await profilePostApi.create({ title, description, skills });
        notify.success(t("createProfilePostSuccess") || "Profile post created");
      }
      form.resetFields({ title: "", description: "" });
      onClose?.();
      onSaved?.();
    } catch (error) {
      if (isValidationError(error)) return;
      notify.error(
        isEdit ? t("updateProfilePostFailed") || "Failed to update profile post" : t("createProfilePostFailed") || "Failed to create profile post",
        getErrorMessage(error) || t("pleaseTryAgain") || "Please try again",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    mode: isEdit ? "edit" : "create",
    form,
    profileName: profile.name,
    profileSkills: Array.isArray(profile.skills) ? profile.skills : [],
    isSubmitting,
    submit,
  };
};

/**
 * Form ứng tuyển vào nhóm qua bài tuyển: chọn vị trí trong danh sách nhóm cần và viết mô tả.
 * Backend nhận một trường message dạng "<vị trí> - <mô tả>".
 */
export const useApplyForm = ({ open, post, onSubmit }) => {
  const { t } = useTranslation();
  const [position, setPosition] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (open) {
      setPosition("");
      setDescription("");
    }
  }, [open, post?.id]);

  const positionOptions = useMemo(
    () =>
      String(post?.position_needed ?? post?.positionNeeded ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [post],
  );

  const submit = () => {
    if (!position || !description) {
      notify.error(t("pleaseFillAllFields") || "Please fill all fields");
      return;
    }
    onSubmit?.({ message: `${position} - ${description}` }, { position, description });
  };

  return { position, setPosition, description, setDescription, positionOptions, submit };
};
