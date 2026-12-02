import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { useClickOutside } from "@/shared/hooks/useClickOutside";

// Danh mục có menu con trên thanh danh mục (vd. Nhóm → Nhóm của tôi, Không gian làm việc).
// Menu dùng position: fixed vì thanh danh mục cuộn ngang (overflow) sẽ cắt mất phần tử absolute.
// item: { label, Icon, tile (class màu ô icon), match: string[] (tiền tố đường dẫn làm mục cha sáng lên), children: [{ to, end?, label, description, Icon, tile }] }
export default function NavMenu({ item }) {
  const { label, Icon, tile, match = [], children } = item;
  const { pathname } = useLocation();
  const [anchor, setAnchor] = useState(null);
  const open = anchor !== null;
  const close = () => setAnchor(null);
  const ref = useClickOutside(close, open);
  const isActive = match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  // Đóng khi chuyển trang, cuộn hoặc đổi kích thước cửa sổ (vị trí menu không còn đúng).
  useEffect(() => {
    setAnchor(null);
  }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const toggle = (e) => {
    if (open) return close();
    const rect = e.currentTarget.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const width = Math.min(320, viewportWidth - 16);
    const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8));
    setAnchor({ top: rect.bottom + 6, left, width });
  };

  return (
    <div ref={ref} className="shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={`relative flex items-center gap-2.5 px-4 py-2.5 font-display text-[15px] font-bold transition-colors ${
          isActive
            ? "text-blue-900 dark:text-blue-200"
            : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white"
        }`}
      >
        <span className={`icon-tile h-8 w-8 ${isActive ? "bg-blue-800 text-white dark:bg-blue-500" : tile}`}>
          <Icon size={17} />
        </span>
        {label}
        <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        {isActive && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-blue-700 dark:bg-blue-300" />}
      </button>

      {open && (
        <div
          role="menu"
          style={anchor}
          className="card-raised fixed z-50 p-1.5"
        >
          {children.map((child) => {
            const ChildIcon = child.Icon;
            return (
              <NavLink
                key={child.to}
                to={child.to}
                end={child.end}
                role="menuitem"
                className={({ isActive: childActive }) =>
                  `flex items-start gap-3 rounded-lg px-3 py-2.5 ${
                    childActive ? "bg-blue-50 dark:bg-blue-950/60" : "hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`
                }
              >
                <span className={`icon-tile mt-0.5 h-9 w-9 ${child.tile}`}>
                  <ChildIcon size={17} />
                </span>
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">{child.label}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500 dark:text-slate-400">{child.description}</span>
                </span>
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}
