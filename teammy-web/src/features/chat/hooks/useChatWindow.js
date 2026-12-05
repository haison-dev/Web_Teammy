import { useEffect, useRef, useState } from "react";
import { chatApi } from "@/features/chat/api/chatApi";
import { chatKeys } from "@/features/chat/api/chatQueries";
import { queryClient } from "@/shared/api/queryClient";
import { toList } from "@/shared/utils/collection";
import { useChatStore } from "@/features/chat/store/chatStore";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { notify } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";

const MAX_MESSAGES = 50;
const TYPING_TIMEOUT_MS = 3000;

// Giá trị rỗng cố định để selector không tạo tham chiếu mới ở mỗi lần render.
const NO_MESSAGES = [];
const NO_ENTRIES = {};

const isGroup = (session) => (session?.type || session?.sessionType || "").toLowerCase().includes("group");

const normalizeMessage = (msg) => ({
  messageId: msg.messageId || msg.id,
  sessionId: msg.sessionId || msg.SessionId,
  groupId: msg.groupId || msg.GroupId,
  content: msg.content || msg.Content,
  type: msg.type || msg.Type || "text",
  senderId: msg.senderId || msg.SenderId,
  senderDisplayName: msg.senderDisplayName || msg.SenderDisplayName,
  createdAt: msg.createdAt || msg.CreatedAt,
});

/**
 * Một cuộc trò chuyện (nhắn riêng hoặc nhóm): tải 50 tin gần nhất, tham gia phòng realtime,
 * gửi tin, báo đang gõ, theo dõi ai đang online.
 * Tin mới chỉ thêm vào danh sách khi server phát lại qua "ReceiveMessage" (tránh trùng tin).
 * bindInput gắn vào ô nhập: <textarea {...bindInput} /> (Enter để gửi, Shift+Enter xuống dòng).
 */
export const useChatWindow = ({ session, currentUser, onNewMessage, initialDraft = "", onDraftUsed }) => {
  const sessionKey = session?.sessionId || session?.id;
  const groupKey = session?.groupId || sessionKey;
  const messages = useChatStore((state) => state.messages[sessionKey]) ?? NO_MESSAGES;
  const typingUsers = useChatStore((state) => state.typingUsers[sessionKey]) ?? NO_ENTRIES;
  const sessionPresence = useChatStore((state) => state.sessionPresence[sessionKey]) ?? NO_ENTRIES;
  const groupPresence = useChatStore((state) => state.groupPresence[groupKey]) ?? NO_ENTRIES;
  const store = useChatStore.getState();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const typingTimeoutRef = useRef(null);
  const onNewMessageRef = useRef(onNewMessage);
  useEffect(() => {
    onNewMessageRef.current = onNewMessage;
  });

  // Điền lời mở đầu soạn sẵn vào ô nhập (một lần), người dùng sửa rồi tự gửi.
  useEffect(() => {
    if (!initialDraft) return;
    setInput((current) => current || initialDraft);
    onDraftUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDraft]);

  const isGroupSession = isGroup(session) || Boolean(session?.groupId);
  const sessionId = session?.sessionId || session?.id || session?.groupId;
  const groupId = session?.groupId || session?.sessionId || session?.id;

  const sendTyping = (isTyping) =>
    isGroupSession ? realtimeClient.typing(groupId, isTyping) : realtimeClient.typingSession(sessionId, isTyping);

  // Tải tin nhắn và tham gia phòng realtime; rời phòng khi đổi cuộc trò chuyện.
  useEffect(() => {
    if (!session) return undefined;
    (async () => {
      setLoading(true);
      try {
        try {
          // Tin nhắn sống trong chatStore (realtime thêm vào); query chỉ để gộp các lần tải trùng.
          // Luôn lấy bản mới vì lúc chưa vào phòng có thể đã lỡ tin.
          const data = await queryClient.fetchQuery({
            queryKey: chatKeys.messages(isGroupSession ? "group" : "session", isGroupSession ? groupId : sessionId),
            queryFn: async () =>
              toList((isGroupSession ? await chatApi.listGroupMessages(groupId) : await chatApi.listMessages(sessionId))?.data),
            staleTime: 0,
          });
          store.setMessages(sessionId, data.length > MAX_MESSAGES ? data.slice(-MAX_MESSAGES) : data);
        } catch (error) {
          logger.error("Failed to load messages:", error.message);
          store.setMessages(sessionId, []);
        }
        await realtimeClient.start();
        await realtimeClient.joinSession(sessionId);
        if (isGroupSession && groupId) await realtimeClient.joinGroup(groupId);
      } catch (error) {
        logger.error("Failed to initialize chat:", error);
        notify.error("Không thể tải tin nhắn");
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      if (sessionId) realtimeClient.leaveSession(sessionId);
      if (isGroupSession && groupId) realtimeClient.leaveGroup(groupId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, groupId, isGroupSession]);

  useEffect(
    () =>
      realtimeClient.on("ReceiveMessage", (msg) => {
        if (!msg) return;
        const message = normalizeMessage(msg);
        if (!message.sessionId) message.sessionId = sessionId;
        if (message.sessionId !== sessionId) return;
        store.addMessage(sessionId, message);
        // Báo cho trang để cập nhật tin cuối ở danh sách hội thoại.
        onNewMessageRef.current?.({ sessionId, message });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId],
  );

  useEffect(
    () =>
      realtimeClient.on("TypingSession", (payload) => {
        if (!payload || payload.sessionId !== sessionId) return;
        const userId = payload.userId || payload.senderId;
        if (!userId || userId === currentUser?.userId) return;
        if (payload.isTyping) store.setTypingUser(sessionId, userId, payload.displayName || payload.senderDisplayName || "Someone");
        else store.removeTypingUser(sessionId, userId);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, currentUser?.userId],
  );

  useEffect(
    () =>
      realtimeClient.on("SessionPresenceChanged", (payload) => {
        if (!payload || payload.sessionId !== sessionId) return;
        const userId = payload.userId || payload.UserId;
        if (!userId) return;
        if (payload.status === "left") store.removeSessionPresence(sessionId, userId);
        else store.setSessionPresence(sessionId, userId, { displayName: payload.displayName || payload.DisplayName || "User", status: "online" });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId],
  );

  useEffect(() => {
    if (!isGroupSession) return undefined;
    return realtimeClient.on("PresenceChanged", (payload) => {
      if (!payload || !groupId) return;
      const userId = payload.userId || payload.UserId;
      if (!userId) return;
      if (payload.status === "left") store.removeGroupPresence(groupId, userId);
      else store.setGroupPresence(groupId, userId, { displayName: payload.displayName || payload.DisplayName || "User", status: "online" });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGroupSession, groupId]);

  const send = async () => {
    const content = input.trim();
    if (!content) return;
    setInput("");
    setSending(true);
    try {
      // Bản refactor trước làm mất lời gọi API này nên tin nhắn không được gửi.
      await (isGroupSession ? chatApi.sendGroupMessage(groupId, content, "text") : chatApi.sendMessage(sessionId, content, "text"));
    } catch (error) {
      logger.error("Failed to send message:", error);
      notify.error("Không thể gửi tin nhắn");
      setInput(content);
    } finally {
      setSending(false);
      await sendTyping(false);
    }
  };

  const changeInput = (value) => {
    setInput(value);
    if (!sessionId) return;
    sendTyping(value.trim().length > 0);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => sendTyping(false), TYPING_TIMEOUT_MS);
  };

  const presence = isGroupSession ? groupPresence : sessionPresence;
  const sessionIsGroup = isGroup(session);

  return {
    loading,
    messages,
    typingUsers,
    presence,
    onlineCount: Object.keys(presence).length,
    /** Trạng thái của người kia khi nhắn riêng ("online" | null). */
    dmUserStatus: !isGroupSession && session?.otherUserId ? sessionPresence[session.otherUserId]?.status || null : null,
    isGroupSession,
    title: sessionIsGroup ? session?.groupName || session?.title || "Chat nhóm" : session?.otherDisplayName || session?.title || "Trò chuyện",
    subtitle: sessionIsGroup ? "Nhóm" : "Trực tiếp",
    input,
    sending,
    send,
    changeInput,
    bindInput: {
      value: input,
      onChange: (event) => changeInput(event.target.value),
      onKeyDown: (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          send();
        }
      },
    },
  };
};
