import { Suspense } from "react";
import { useRoutes } from "react-router-dom";
import routes from "@/app/router/routes";
import LoadingState from "@/shared/components/LoadingState";
import FeedbackHost from "@/shared/feedback/FeedbackHost";
import RoleBasedRedirect from "@/app/router/RoleBasedRedirect";
import { useRealtimeConnection } from "./useRealtimeConnection";
import { useInvitationSync } from "@/features/invitations/hooks/useInvitationSync";

export default function App() {
  const element = useRoutes(routes);
  useRealtimeConnection();
  useInvitationSync();

  return (
    <>
      <Suspense fallback={<LoadingState fullscreen message="Launching Teammy..." />}>
        <RoleBasedRedirect>{element}</RoleBasedRedirect>
      </Suspense>
      <FeedbackHost />
    </>
  );
}
