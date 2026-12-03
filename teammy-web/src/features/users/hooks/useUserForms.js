import { useEffect, useState } from "react";
import { userApi } from "@/features/users/api/userApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { downloadCredentialFile } from "@/shared/utils/fileUtils";

export const USER_ROLES = ["Admin", "Moderator", "Mentor", "Student"];
const ROLES_WITH_MAJOR = ["Student", "Mentor", "Moderator"];

const normalize = (value) => String(value || "").trim().toLowerCase();

/** Lỗi 409 từ backend (trùng email hoặc mã sinh viên) được gắn vào đúng ô. Trả true nếu đã xử lý. */
const applyConflictError = (error, form) => {
  if (error?.status !== 409) return false;
  const message = getErrorMessage(error);
  if (message.startsWith("Email")) {
    form.setErrors({ email: "Email đã tồn tại." });
    return true;
  }
  if (message.includes("StudentCode")) {
    form.setErrors({ studentCode: "Mã sinh viên đã tồn tại." });
    return true;
  }
  return false;
};

const onlyFor = (roles, rule) => ({
  validator: (value, values) =>
    roles.includes(values.role) && (value === undefined || value === null || value === "") ? rule.message : undefined,
});

/** Tạo tài khoản cán bộ và tải mật khẩu tạm đúng một lần. */
export const useUserAddForm = ({ onClose, onAdd, majorList, existingUsers = [] }) => {
  const [submitting, setSubmitting] = useState(false);

  const form = useFormState({
    initialValues: { name: "", email: "", role: "Mentor", majorId: undefined },
    rules: {
      name: [{ required: true, message: "Vui lòng nhập họ tên" }],
      email: [{ required: true, type: "email", message: "Email không hợp lệ" }],
      role: [{ required: true, message: "Chọn vai trò" }],
      majorId: [onlyFor(ROLES_WITH_MAJOR, { message: "Chọn chuyên ngành" })],

    },
  });

  const setRole = (role) => {
    form.setFieldsValue(role === "Admin" ? { role, majorId: undefined } : { role });
  };

  const submit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      if (existingUsers.some((u) => normalize(u.email) === normalize(values.email))) {
        form.setErrors({ email: "Email đã tồn tại." });
        return;
      }

      const payload = {
        email: values.email,
        displayName: values.name,
        role: values.role,
        majorId: ROLES_WITH_MAJOR.includes(values.role) ? values.majorId || null : null,
      };

      const response = await userApi.adminCreate(payload);
      const created = response.data;
      downloadCredentialFile(response.data2nd);
      const majorName = created.majorName || majorList?.find((m) => m.majorId === payload.majorId)?.majorName || "";
      onAdd?.({
        key: created.userId || created.id || Date.now(),
        name: created.displayName || payload.displayName,
        email: created.email || payload.email,
        role: (created.role && String(created.role).charAt(0).toUpperCase() + String(created.role).slice(1)) || payload.role,
        major: majorName,
        studentCode: null,
        gpa: null,
        semesterId: null,
        avatarUrl: created.avatarUrl || null,
        displayName: created.displayName || payload.displayName,
        majorId: created.majorId || payload.majorId || null,
        isActive: created.isActive ?? true,
        status: created.isActive === false ? "Suspended" : "Active",
        raw: created,
      });
      notify.success("Đã tạo tài khoản.", "Gửi riêng mật khẩu tạm rồi xóa tệp.");
      form.resetFields();
      onClose?.();
    } catch (error) {
      if (isValidationError(error) || applyConflictError(error, form)) return;
      notify.error("Thêm người dùng thất bại.", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return { form, setRole, submitting, submit, showMajor: ROLES_WITH_MAJOR.includes(form.values.role) };
};

const EDIT_FIELDS = ["displayName", "email", "role", "isActive", "majorId", "studentCode", "gpa"];

/**
 * Form sửa người dùng (admin). Trường: displayName, email, role, isActive, majorId,
 * studentCode và gpa cho sinh viên.
 */
export const useUserEditForm = ({ open, onClose, user, onSave }) => {
  const { majors, isLoading: majorsLoading } = useMajors({ enabled: open });

  const [submitting, setSubmitting] = useState(false);
  const form = useFormState({
    initialValues: {},
    rules: {
      displayName: [{ required: true, message: "Vui lòng nhập tên hiển thị" }],
      email: [
        { required: true, message: "Vui lòng nhập email" },
        { type: "email", message: "Email không hợp lệ" },
      ],
      role: [{ required: true, message: "Chọn vai trò" }],
      majorId: [{ required: true, message: "Vui lòng nhập chuyên ngành" }],
      studentCode: [onlyFor(["Student"], { message: "Vui lòng nhập mã sinh viên" })],
      gpa: [
        onlyFor(["Student"], { message: "Vui lòng nhập Điểm Trung Bình" }),
        {
          validator: (value, values) =>
            values.role === "Student" && value !== "" && value != null && !/^[0-9](\.[0-9]{1,2})?$/.test(String(value))
              ? "Điểm Trung Bình phải từ 0.0 đến 4.0"
              : undefined,
        },
      ],

    },
  });

  useEffect(() => {
    if (!open || !user) {
      form.resetFields({});
      return;
    }
    const raw = user.raw ?? {};
    let isActive = raw.isActive;
    if (isActive === undefined) isActive = user.isActive !== undefined ? Boolean(user.isActive) : user.status === "Active";
    form.resetFields({
      displayName: user.displayName ?? user.name ?? "",
      email: user.email ?? "",
      role: user.role,
      isActive,
      majorId: raw.majorId ?? user.majorId ?? undefined,
      studentCode: user.studentCode ?? "",
      gpa: raw.gpa ?? user.gpa ?? "",

    });
    // Chỉ nạp lại khi mở modal hoặc đổi người dùng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  // Dữ liệu người dùng chỉ có tên chuyên ngành thì tìm id tương ứng.
  useEffect(() => {
    if (!open || !user?.major || user.raw?.majorId || user.majorId) return;
    const found = majors.find((major) => (major.majorName ?? major.name) === user.major);
    if (found) form.setFieldsValue({ majorId: found.majorId ?? found.id });
  }, [open, user, majors, form]);

  const submit = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch (error) {
      if (isValidationError(error)) return;
      throw error;
    }
    setSubmitting(true);
    try {
      const body = Object.fromEntries(EDIT_FIELDS.map((field) => [field, values[field]]));
      if (body.gpa !== "" && body.gpa != null) body.gpa = Number(body.gpa);
      const payload = (await userApi.adminUpdate(user?.raw?.userId || user?.key || user?.id, body)).data;
      notify.success("Đã cập nhật người dùng");

      const updated = {
        ...user,
        ...body,
        raw: payload,
        name: body.displayName ?? payload?.displayName ?? user?.name,
        displayName: payload?.displayName ?? body.displayName,
        email: payload?.email ?? body.email,
        phone: payload?.phone ?? user?.phone,
        role: payload?.role ?? body.role,
        isActive: payload?.isActive !== undefined ? payload.isActive : body.isActive,
        studentCode: payload?.studentCode ?? body.studentCode,
        gpa: payload?.gpa ?? body.gpa,
      };
      const majorId = body.majorId ?? payload?.majorId;
      const major = majors.find((m) => String(m.majorId ?? m.id) === String(majorId));
      if (major) updated.major = major.majorName ?? major.name ?? updated.major;

      onSave?.(updated);
      onClose?.();
    } catch (error) {
      if (applyConflictError(error, form)) return;
      notify.error("Cập nhật thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return { form, submitting, submit, majors, majorsLoading };
};
