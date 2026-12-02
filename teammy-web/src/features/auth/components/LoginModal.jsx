import { useEffect } from "react";
import { X } from "lucide-react";
import LoginForm from "@/features/auth/components/LoginForm";
import { useLoginModalStore } from "@/features/auth/store/loginModalStore";
import Logo from "@/shared/components/Logo";

// Modal đăng nhập trên các trang công khai. Mở bằng useLoginModalStore().show(); đóng bằng Esc, nút X hoặc bấm ra ngoài.
// Form chỉ được tạo khi modal mở để không chạy logic chuyển hướng của useLoginForm khi không cần.
export default function LoginModal() {
  const open = useLoginModalStore((state) => state.open);
  const hide = useLoginModalStore((state) => state.hide);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && hide();
    document.addEventListener("keydown", onKey);
    // Khóa cuộn trang phía sau khi modal mở.
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, hide]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && hide()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        className="relative w-full max-w-md rounded-xl border border-slate-300 bg-white p-8 dark:border-slate-700 dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={hide}
          aria-label="Đóng"
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X size={18} />
        </button>

        <Logo className="h-7 w-28" />
        <h2 id="login-modal-title" className="mt-6 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Đăng nhập
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
          Dùng tài khoản do nhà trường cấp để tiếp tục.
        </p>

        <div className="mt-8">
          <LoginForm autoFocus onSuccess={hide} />
        </div>
      </div>
    </div>
  );
}
