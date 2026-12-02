import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { useClickOutside } from "@/shared/hooks/useClickOutside";

// Mục trên thanh điều hướng (roleMenus.jsx): link dạng viên thuốc, hoặc menu thả xuống khi có children.

const PILL = "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors";
const PILL_ACTIVE = "bg-ink text-canvas";
const PILL_IDLE = "text-ink-soft hover:bg-sunken hover:text-ink";

const matches = (pathname, prefixes = []) => prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export function NavItem({ item }) {
  const { pathname } = useLocation();
  const { Icon } = item;
  // Mục có match sáng lên ở mọi trang con (vd. Nhóm → /my-group/:id/workspace).
  const forced = item.match ? matches(pathname, item.match) : null;
  return (
    <NavLink
      to={item.path}
      end={item.end}
      className={({ isActive }) => `${PILL} ${(forced ?? isActive) ? PILL_ACTIVE : PILL_IDLE}`}
    >
      <Icon size={16} className="md:hidden lg:block" />
      {item.label}
    </NavLink>
  );
}

// Menu dùng position: fixed vì thanh điều hướng có thể cuộn ngang (overflow) sẽ cắt mất phần tử absolute.
export default function NavMenu({ item }) {
  const { pathname } = useLocation();
  const [anchor, setAnchor] = useState(null);
  const open = anchor !== null;
  const close = () => setAnchor(null);
  const ref = useClickOutside(close, open);
  const active = matches(pathname, item.match);
  const { Icon } = item;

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

  return (
    <div ref={ref} className="shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          if (open) return close();
          const r = e.currentTarget.getBoundingClientRect();
          setAnchor({ left: r.left, top: r.bottom + 8 });
        }}
        className={`${PILL} ${active ? PILL_ACTIVE : PILL_IDLE}`}
      >
        <Icon size={16} className="md:hidden lg:block" />
        {item.label}
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          role="menu"
          style={{ left: anchor.left, top: anchor.top }}
          className="fixed z-50 w-56 animate-pop-in rounded-2xl border border-line bg-surface p-1.5 shadow-pop"
        >
          {item.children.map((child) => (
            <NavLink
              key={child.key}
              role="menuitem"
              to={child.path}
              className={({ isActive }) =>
                `block rounded-xl px-3 py-2 text-sm font-medium ${isActive ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "text-ink hover:bg-sunken"}`
              }
            >
              {child.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
