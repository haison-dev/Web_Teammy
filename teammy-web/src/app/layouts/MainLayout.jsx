import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useSession } from "./hooks/useSession";
import { useInvitationNotifications } from "./hooks/useInvitationNotifications";
import NotificationList from "./NotificationList";

// Layout tạm cho trang công khai và sinh viên. Logic nằm trong hooks/; thay phần JSX khi thiết kế lại.
const STUDENT_LINKS = [
  { to: "/forum", label: "forum" },
  { to: "/discover", label: "discover" },
  { to: "/my-group", label: "myGroups" },
  { to: "/workspace", label: "workspace" },
  { to: "/messages", label: "messages" },
];

export default function MainLayout({ children }) {
  const { t } = useTranslation();
  const { userInfo, isAuthenticated, language, toggleLanguage, signOut } = useSession();
  const { notifications, processingId, accept, reject, getNotificationId } = useInvitationNotifications();
  const [bellOpen, setBellOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="flex h-14 items-center gap-4 border-b bg-white px-4">
        <Link to="/" className="font-black">Teammy.</Link>
        {isAuthenticated &&
          STUDENT_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={({ isActive }) => (isActive ? "font-semibold" : "")}>
              {t(link.label) || link.label}
            </NavLink>
          ))}
        <div className="ml-auto flex items-center gap-3">
          <button type="button" onClick={toggleLanguage}>{language}</button>
          {isAuthenticated ? (
            <>
              <div className="relative">
                <button type="button" onClick={() => setBellOpen((v) => !v)}>
                  Bell ({notifications.length})
                </button>
                {bellOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-80 rounded border bg-white shadow">
                    <NotificationList
                      items={notifications}
                      processingId={processingId}
                      getNotificationId={getNotificationId}
                      onAccept={accept}
                      onReject={reject}
                    />
                  </div>
                )}
              </div>
              <Link to="/profile">{userInfo?.displayName || userInfo?.email || "Profile"}</Link>
              <button type="button" onClick={() => signOut("/")}>{t("logout") || "Logout"}</button>
            </>
          ) : (
            <Link to="/login">{t("signIn") || "Sign in"}</Link>
          )}
        </div>
      </nav>
      <main>{children || <Outlet />}</main>
    </div>
  );
}
