import { useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { startNetworkOutageSync } from "@/features/connectivity/utils/networkOutageSync";

export function useNetworkStatus() {
  const [status, setStatus] = useState(() => navigator.onLine ? null : "offline");
  const userId = useAuthStore(s => s.userInfo?.userId);
  const mustChangePassword = useAuthStore(s => s.userInfo?.mustChangePassword);

  useEffect(() => {
    let offline;
    let hideTimer;
    function update() {
      if (!navigator.onLine) {
        clearTimeout(hideTimer);
        setStatus("offline");
      } else if (offline) {
        setStatus("restored");
        hideTimer = setTimeout(() => setStatus(null), 4500);
      } else if (offline === undefined) {
        setStatus(null);
      }
      offline = !navigator.onLine;
    }
    update();
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(hideTimer);
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
      window.removeEventListener("focus", update);
    };
  }, []);

  useEffect(() => {
    if (userId && !mustChangePassword) return startNetworkOutageSync(userId);
  }, [userId, mustChangePassword]);

  return status;
}
