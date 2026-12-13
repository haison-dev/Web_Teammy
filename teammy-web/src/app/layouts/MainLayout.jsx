import { Link, Outlet } from "react-router-dom";
import { LOGIN_ROUTE_STATE, ROUTER_URL } from "@/shared/constants/routes";
import { UserRoundCheck } from "lucide-react";
import AppShell from "./AppShell";
import { getRoleMenus } from "./roleMenus";
import { useSession } from "./hooks/useSession";
import { useActivityInbox } from "./hooks/useGroupActivityNotifications";
import { useInvitationNotifications } from "./hooks/useInvitationNotifications";
import { useProfileGate } from "./hooks/useProfileGate";
import NotificationList from "./NotificationList";
import Logo from "@/shared/components/Logo";
import ThemeToggle from "@/shared/components/ThemeToggle";
import { getHomePath, normalizeRole } from "@/features/auth/utils/roleUtils";
import CompleteProfileForm from "@/features/profile/components/CompleteProfileForm";

// Layout các trang của sinh viên (và trang hồ sơ cho mọi vai trò). Khung chung nằm ở AppShell.
// requireProfile: sinh viên chưa hoàn thiện hồ sơ thì chỉ thấy lời nhắc và form, không thấy nội dung trang.

function ProfileGate({ onOpen }) {
  return (
    <div className="card-raised mx-auto max-w-md px-8 py-12 text-center">
      <span className="icon-tile mx-auto h-14 w-14 bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
        <UserRoundCheck size={26} />
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold text-ink">Hoàn thiện hồ sơ để tiếp tục</h1>
      <p className="mt-3 leading-7 text-ink-soft">Chọn vị trí mong muốn và các kỹ năng của bạn để hệ thống gợi ý nhóm phù hợp.</p>
      <button type="button" onClick={onOpen} className="btn-primary mt-8 px-6 py-2.5 text-sm">
        Hoàn thiện hồ sơ
      </button>
    </div>
  );
}

/** Trang hồ sơ mở khi chưa đăng nhập: thanh trên tối giản. */
function GuestShell({ children }) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-[110rem] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link to="/" aria-label="Trang chủ">
            <Logo className="h-9" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to={ROUTER_URL.COMMON.HOME} state={LOGIN_ROUTE_STATE} className="btn-primary px-4 py-2 text-sm">
              Đăng nhập
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[110rem] px-4 py-8 sm:px-6 lg:px-10">{children}</main>
    </div>
  );
}

export default function MainLayout({ children, requireProfile = false }) {
  const { userInfo, role, isAuthenticated, signOut } = useSession();
  const gate = useProfileGate(requireProfile);
  const { notifications, processingId, accept, reject, getNotificationId } = useInvitationNotifications();
  const inbox = useActivityInbox(isAuthenticated, role);
  const content = children || <Outlet />;

  if (!isAuthenticated) return <GuestShell>{content}</GuestShell>;

  const roleKey = normalizeRole(role);
  return (
    <AppShell
      menus={getRoleMenus(roleKey, userInfo?.permissions)}
      homePath={getHomePath(role)}
      profilePath="/profile"
      userInfo={userInfo}
      role={roleKey}
      onSignOut={() => signOut("/")}
      bell={{
        count: notifications.length + inbox.unreadCount,
        onOpen: inbox.markRead,
        content: (
          <NotificationList
            items={[...inbox.items, ...notifications]}
            processingId={processingId}
            getNotificationId={getNotificationId}
            onAccept={accept}
            onReject={reject}
          />
        ),
      }}
    >
      {gate.needsProfile ? <ProfileGate onOpen={gate.openForm} /> : content}
      <CompleteProfileForm open={gate.formOpen} profileData={gate.userInfo} onComplete={gate.complete} onClose={gate.closeForm} />
    </AppShell>
  );
}
