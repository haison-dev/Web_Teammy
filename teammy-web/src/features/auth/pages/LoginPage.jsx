import React, { useEffect } from "react";
import { notification } from "antd";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getHomePath } from "@/features/auth/utils/roleUtils";
import { getErrorMessage } from "@/shared/api/apiError";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LoginPage = () => {
  const login = useAuthStore((state) => state.login);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userInfo = useAuthStore((state) => state.userInfo);
  const role = useAuthStore((state) => state.role);
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(false);
  const [formData, setFormData] = React.useState({
    email: "",
    password: "",
  });
  const [errors, setErrors] = React.useState({});

  useEffect(() => {
    if (isAuthenticated && (role || userInfo)) {
      navigate(getHomePath(role || userInfo?.role), { replace: true });
    }
  }, [isAuthenticated, userInfo, role, navigate]);

  const validateForm = () => {
    const newErrors = {};
    const email = formData.email.trim();

    if (!email) {
      newErrors.email = "Vui lòng nhập email.";
    } else if (!EMAIL_PATTERN.test(email)) {
      newErrors.email = "Email không hợp lệ.";
    }

    if (!formData.password) {
      newErrors.password = "Vui lòng nhập mật khẩu.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (loading || !validateForm()) return;
    setLoading(true);

    try {
      const userData = await login(
        formData.email.trim(),
        formData.password,
      );

      notification.success({ message: "Đăng nhập thành công!" });
      navigate(getHomePath(userData?.role));
    } catch (error) {
      notification.error({
        message: "Đăng nhập thất bại",
        description: getErrorMessage(error, "Vui lòng thử lại."),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Xóa lỗi của ô khi người dùng nhập lại
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Animated Background Decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob"></div>
        <div className="absolute top-40 right-10 w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-2000"></div>
        <div className="absolute -bottom-8 left-1/2 w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-4000"></div>
      </div>

      {/* Logo + Title */}
      <div className="flex flex-col items-center mb-10 relative z-10 animate-fadeIn">
        <div className="text-5xl font-black tracking-tight mt-10">Teammy.</div>
        <div className="mt-2 text-sm font-medium text-gray-600">
          Collaborative workspace for teams
        </div>
      </div>

      {/* Main box */}
      <div className="w-full max-w-md bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/50 px-10 py-12 space-y-8 relative z-10 animate-slideUp">
        {/* Shine effect */}
        <div className="absolute inset-0 rounded-3xl bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 transform translate-x-[-200%] animate-shine"></div>

        <div className="text-center space-y-3">
          <h1 className="text-4xl font-black text-gray-900 tracking-tight">
            Welcome back
          </h1>
          <p className="text-gray-600 text-base font-medium">
            Sign in to your account to access Teammy
          </p>
        </div>

        {/* Fixed Campus Display */}
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl px-5 py-4 border border-indigo-100">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-indigo-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
            <div className="text-sm">
              <span className="font-semibold text-gray-500">Campus:</span>{" "}
              <span className="font-bold text-gray-900">FU-Hồ Chí Minh</span>
            </div>
          </div>
        </div>

        {/* Email/Password Form */}
        <form onSubmit={handleEmailLogin} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              className={`w-full px-4 py-3 rounded-xl border-2 ${
                errors.email ? "border-red-400" : "border-gray-200"
              } focus:border-indigo-400 focus:outline-none transition-colors`}
              placeholder="ban@teammy.local"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-500">{errors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-gray-700 mb-2">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              className={`w-full px-4 py-3 rounded-xl border-2 ${
                errors.password ? "border-red-400" : "border-gray-200"
              } focus:border-indigo-400 focus:outline-none transition-colors`}
              placeholder="Enter your password"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-500">{errors.password}</p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-2xl py-4 px-6 font-bold hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Signing in...
              </span>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-gray-500 space-y-1 pt-2">
          <p className="font-medium">
            By continuing, you agree to Teammy's{" "}
            <span className="text-indigo-600 hover:text-indigo-700 cursor-pointer underline-offset-2 hover:underline">
              terms of use
            </span>
          </p>
        </div>
      </div>

      {/* Footer text */}
      <div className="mt-8 text-center text-sm text-gray-500 relative z-10 animate-fadeIn animation-delay-200">
        <p className="font-medium">Need help? Contact support team</p>
      </div>
    </div>
  );
};

export default LoginPage;
