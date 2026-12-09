import { Suspense } from "react";
import { useLocation, useRoutes } from "react-router-dom";
import routes from "@/app/router/routes";
import LoadingState from "@/shared/components/LoadingState";
import OfflineRouteBoundary from "@/app/router/OfflineRouteBoundary";
import { useNetworkStatus } from "@/features/connectivity/hooks/useNetworkStatus";
import NetworkStatusBanner from "@/features/connectivity/components/NetworkStatusBanner";
import FeedbackHost from "@/shared/feedback/FeedbackHost";
import RoleBasedRedirect from "@/app/router/RoleBasedRedirect";
import { useRealtimeConnection } from "./useRealtimeConnection";
import { useInvitationSync } from "@/features/invitations/hooks/useInvitationSync";

export default function App() {
  const element = useRoutes(routes);
  const { pathname } = useLocation();
  const networkStatus = useNetworkStatus();
  useRealtimeConnection();
  useInvitationSync();

  return (
    <>
      <OfflineRouteBoundary pathname={pathname} offline={networkStatus === "offline"}>
        <Suspense fallback={<LoadingState fullscreen message="Launching Teammy..." />}>
          <RoleBasedRedirect>{element}</RoleBasedRedirect>
        </Suspense>
      </OfflineRouteBoundary>
      <NetworkStatusBanner status={networkStatus} />
      <FeedbackHost />
    </>
  );
}
