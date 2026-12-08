import * as signalR from "@microsoft/signalr";
import { API_ORIGIN } from "@/shared/config/env";
import logger from "@/shared/utils/logger";

/** Các sự kiện hub gửi xuống. Tên phải khớp chính xác với backend. */
export const REALTIME_EVENTS = Object.freeze([
  "ReceiveMessage",
  "MessageUpdated",
  "SessionPresenceChanged",
  "PresenceChanged",
  "TypingSession",
  "InvitationCreated",
  "InvitationStatusChanged",
  "PendingUpdated",
  "GroupStatusChanged",
  "WorkspaceChanged",
  "GroupActivityCreated",
  "GroupNotification",
  "AnnouncementCreated",
  "ForumChanged",
  "ModerationReportCreated",
  "PermissionsChanged",
  // Sự kiện nội bộ: phát khi kết nối được khôi phục, để nơi đang xem tải lại phần đã lỡ.
  "Reconnected",
]);

/** Một kết nối SignalR dùng chung cho chat, lời mời và trạng thái nhóm. */
class RealtimeClient {
  connection = null;
  startPromise = null;
  currentSessionId = null;
  // Số nơi đang dùng mỗi nhóm (chat, workspace...) để chỉ rời nhóm khi không còn ai cần.
  groupRefs = new Map();
  forumRefs = 0;
  retryTimer = null;
  connected = false;
  statusListeners = new Set();
  listeners = new Map(REALTIME_EVENTS.map((event) => [event, new Set()]));

  // Nhiều nơi gọi cùng lúc phải dùng chung một lần kết nối.
  start() {
    if (!this.startPromise) {
      const pending = this.connect().catch((error) => {
        if (this.startPromise === pending) {
          this.startPromise = null;
          this.connection = null;
        }
        throw error;
      });
      this.startPromise = pending;
    }
    return this.startPromise;
  }

  async connect() {
    const connection = new signalR.HubConnectionBuilder()
      // Xác thực bằng cookie HttpOnly nên phải gửi kèm cookie; không còn truyền token qua URL.
      .withUrl(`${API_ORIGIN}/groupChatHub`, { withCredentials: true })
      .withAutomaticReconnect([0, 0, 3000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    this.listeners.forEach((callbacks, event) => {
      connection.on(event, (payload) => this.emit(event, callbacks, payload));
    });

    connection.onreconnecting(() => this.setConnected(false));
    connection.onreconnected(() => this.handleReconnected());
    connection.onclose(() => this.handleClose(connection));

    this.connection = connection;
    await connection.start();
    if (this.connection === connection) this.setConnected(true);
    return connection;
  }

  // Kết nối mới không còn nằm trong các nhóm SignalR cũ nên phải vào lại, rồi báo để màn hình tải lại phần đã lỡ.
  async handleReconnected() {
    this.setConnected(true);
    await Promise.all([
      ...[...this.groupRefs.keys()].map((groupId) => this.invoke("JoinGroup", groupId)),
      this.currentSessionId ? this.invoke("JoinSession", this.currentSessionId) : null,
      this.forumRefs > 0 ? this.invoke("JoinForum") : null,
    ]);
    this.emit("Reconnected", this.listeners.get("Reconnected"));
  }

  // Hết số lần tự kết nối lại mà vẫn đang đăng nhập thì thử kết nối mới.
  handleClose(connection) {
    if (this.connection !== connection) return;
    this.connection = null;
    this.startPromise = null;
    this.setConnected(false);
    this.retryTimer = setTimeout(() => {
      this.start().catch((error) => logger.warn("Không kết nối lại được realtime", error));
    }, 5000);
  }

  setConnected(connected) {
    if (this.connected === connected) return;
    this.connected = connected;
    this.statusListeners.forEach((listener) => listener());
  }

  // Hai hàm dưới là mũi tên để truyền thẳng vào useSyncExternalStore.
  subscribeStatus = (listener) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  isConnected = () => this.connected;

  emit(event, callbacks, payload) {
    callbacks.forEach((callback) => {
      try {
        callback(payload);
      } catch (error) {
        logger.error(`Lỗi khi xử lý sự kiện ${event}`, error);
      }
    });
  }

  async stop() {
    const { connection } = this;
    clearTimeout(this.retryTimer);
    this.setConnected(false);
    this.connection = null;
    this.startPromise = null;
    this.currentSessionId = null;
    this.groupRefs.clear();
    this.forumRefs = 0;
    if (!connection) return;
    try {
      await connection.stop();
    } catch (error) {
      logger.warn("Không đóng được kết nối realtime", error);
    }
  }

  /** Đăng ký nhận sự kiện. Trả về hàm hủy đăng ký. */
  on(event, callback) {
    const callbacks = this.listeners.get(event);
    if (!callbacks) {
      logger.warn(`Sự kiện realtime không được hỗ trợ: ${event}`);
      return () => {};
    }
    callbacks.add(callback);
    return () => callbacks.delete(callback);
  }

  // Hub ném HubException khi không có quyền hoặc id sai, nên mọi lời gọi đều phải bắt lỗi.
  async invoke(method, ...args) {
    if (this.connection?.state !== signalR.HubConnectionState.Connected) return;
    try {
      await this.connection.invoke(method, ...args);
    } catch (error) {
      logger.warn(`Gọi ${method} thất bại`, error);
    }
  }

  async join(method, ...args) {
    try {
      await this.start();
    } catch (error) {
      logger.warn("Không kết nối được realtime", error);
      return;
    }
    await this.invoke(method, ...args);
  }

  async joinSession(sessionId) {
    if (!sessionId) return;
    if (this.currentSessionId && this.currentSessionId !== sessionId) {
      await this.leaveSession(this.currentSessionId);
    }
    this.currentSessionId = sessionId;
    await this.join("JoinSession", sessionId);
  }

  async leaveSession(sessionId) {
    if (!sessionId) return;
    if (this.currentSessionId === sessionId) this.currentSessionId = null;
    await this.invoke("LeaveSession", sessionId);
  }

  async joinGroup(groupId) {
    if (!groupId) return;
    const count = this.groupRefs.get(groupId) || 0;
    this.groupRefs.set(groupId, count + 1);
    // Đã vào rồi thì không gọi lại (mỗi lần vào hub lại báo "joined" cho cả nhóm).
    if (count === 0) await this.join("JoinGroup", groupId);
  }

  async leaveGroup(groupId) {
    if (!groupId) return;
    const count = this.groupRefs.get(groupId) || 0;
    if (count > 1) {
      this.groupRefs.set(groupId, count - 1);
      return;
    }
    this.groupRefs.delete(groupId);
    if (count === 1) await this.invoke("LeaveGroup", groupId);
  }

  async joinForum() {
    this.forumRefs += 1;
    if (this.forumRefs === 1) await this.join("JoinForum");
  }

  async leaveForum() {
    if (this.forumRefs === 0) return;
    this.forumRefs -= 1;
    if (this.forumRefs === 0) await this.invoke("LeaveForum");
  }

  async typing(groupId, isTyping = false) {
    if (groupId) await this.invoke("Typing", groupId, isTyping);
  }

  async typingSession(sessionId, isTyping = false) {
    if (sessionId) await this.invoke("TypingSession", sessionId, isTyping);
  }
}

export const realtimeClient = new RealtimeClient();
