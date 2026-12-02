import { useEffect, useRef, useSyncExternalStore } from "react";
import { realtimeClient } from "./realtimeClient";

/**
 * Lắng nghe một sự kiện của hub trong vòng đời component.
 * Luôn gọi handler mới nhất nên không cần bọc handler bằng useCallback.
 */
export const useRealtimeEvent = (event, handler) => {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(
    () => realtimeClient.on(event, (payload) => handlerRef.current(payload)),
    [event],
  );
};

export const useRealtimeStatus = () =>
  useSyncExternalStore(realtimeClient.subscribeStatus, realtimeClient.isConnected);
