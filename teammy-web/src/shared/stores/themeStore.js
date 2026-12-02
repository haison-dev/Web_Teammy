import { create } from "zustand";

const STORAGE_KEY = "teammy-theme";

/** Theme đã lưu; chưa chọn bao giờ thì theo cài đặt hệ điều hành. Khớp với đoạn script trong index.html. */
const readInitialTheme = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Trình duyệt chặn localStorage thì dùng cài đặt hệ điều hành.
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const applyTheme = (theme) => {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Không lưu được thì theme chỉ giữ trong phiên này.
  }
};

/** Theme sáng/tối của giao diện. Đổi theme sẽ gắn/bỏ class "dark" trên thẻ <html> và lưu lại lựa chọn. */
export const useThemeStore = create((set, get) => ({
  theme: readInitialTheme(),
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggleTheme: () => get().setTheme(get().theme === "dark" ? "light" : "dark"),
}));
