import { networkOutageApi } from "@/features/connectivity/api/networkOutageApi";
import logger from "@/shared/utils/logger";

function loadPending(key) {
  try {
    const entries = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(entries)) return entries.filter(e => e?.outageId && e.disconnectedAt);
  } catch (error) {
    logger.warn("Không thể đọc nhật ký kết nối của tab.", error);
  }
  return [];
}

function createOutageId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // randomUUID chỉ có trên HTTPS; getRandomValues cũng dùng được khi chạy HTTP trong mạng nội bộ.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function startNetworkOutageSync(userId) {
  const key = `teammy-network-outages:${userId}`;
  const pending = loadPending(key);
  const controller = new AbortController();
  let sending = false;
  let retryTimer;
  let retryDelay = 5000;

  function save() {
    try {
      if (pending.length) sessionStorage.setItem(key, JSON.stringify(pending));
      else sessionStorage.removeItem(key);
    } catch (error) {
      logger.warn("Nhật ký kết nối chỉ được giữ trong bộ nhớ của tab.", error);
    }
  }

  async function flush() {
    if (sending || !navigator.onLine) return;
    clearTimeout(retryTimer);
    sending = true;
    try {
      while (navigator.onLine && pending[0]?.reconnectedAt) {
        try {
          await networkOutageApi.record(userId, pending[0], controller.signal);
        } catch (error) {
          if (controller.signal.aborted) return;
          logger.warn("Chưa gửi được nhật ký kết nối.", error);
          if (error.status === 401 || error.status === 403) return;
          if (error.status !== 400 && error.status !== 409) {
            retryTimer = setTimeout(flush, retryDelay);
            retryDelay = Math.min(retryDelay * 2, 60000);
            return;
          }
        }
        if (controller.signal.aborted) return;
        pending.shift();
        save();
        retryDelay = 5000;
      }
    } finally {
      sending = false;
    }
  }

  function observe() {
    const last = pending.at(-1);
    const open = last && !last.reconnectedAt;
    const now = new Date().toISOString();
    if (!navigator.onLine) {
      if (!open) {
        pending.push({ outageId: createOutageId(), disconnectedAt: now });
        save();
      }
      return;
    }
    if (open) {
      last.reconnectedAt = now < last.disconnectedAt ? last.disconnectedAt : now;
      save();
    }
    void flush();
  }

  window.addEventListener("online", observe);
  window.addEventListener("offline", observe);
  window.addEventListener("focus", observe);
  observe();
  return () => {
    controller.abort();
    clearTimeout(retryTimer);
    window.removeEventListener("online", observe);
    window.removeEventListener("offline", observe);
    window.removeEventListener("focus", observe);
  };
}
