import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import { ROUTER_URL } from "@/shared/constants/routes";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState } from "@/shared/hooks/useFormState";

const RULES = {
  email: [
    { required: true, whitespace: true, message: "Vui lòng nhập email." },
    { type: "email", message: "Email không hợp lệ." },
  ],
  password: [{ required: true, message: "Vui lòng nhập mật khẩu." }],
};

/**
 * Đăng nhập bằng email và mật khẩu. Đã đăng nhập thì chuyển về trang chủ theo vai trò.
 * onSuccess: gọi sau khi đăng nhập thành công, trước khi chuyển trang (modal dùng để tự đóng).
 * Dùng: <form onSubmit={submit}><input {...form.bind("email")} /> {form.errors.email} ...</form>
 */
export const useLoginForm = ({ onSuccess } = {}) => {
  const login = useAuthStore((state) => state.login);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userInfo = useAuthStore((state) => state.userInfo);
  const role = useAuthStore((state) => state.role);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const form = useFormState({ initialValues: { email: "", password: "" }, rules: RULES });

  useEffect(() => {
    if (isAuthenticated && (role || userInfo)) {
      navigate(userInfo?.mustChangePassword ? ROUTER_URL.COMMON.FIRST_PASSWORD_CHANGE : getHomePath(role || userInfo?.role), { replace: true });
    }
  }, [isAuthenticated, userInfo, role, navigate]);

  const submit = async (event) => {
    event?.preventDefault?.();
    if (loading) return;
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setLoading(true);
    try {
      const userData = await login(values.email.trim(), values.password);
      notify.success("Đăng nhập thành công!");
      onSuccess?.(userData);
      navigate(userData?.mustChangePassword ? ROUTER_URL.COMMON.FIRST_PASSWORD_CHANGE : getHomePath(userData?.role), { replace: true });
    } catch (error) {
      notify.error("Đăng nhập thất bại", getErrorMessage(error, "Vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  };

  return { form, loading, submit };
};
