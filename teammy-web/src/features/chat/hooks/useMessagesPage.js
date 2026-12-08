import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { chatApi } from "@/features/chat/api/chatApi";
import { chatKeys, chatQueries } from "@/features/chat/api/chatQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import logger from "@/shared/utils/logger";

export const CONVERSATION_FILTERS = ["all", "dm", "group"];

const getType = (c) => {
  const raw = (c?.type || c?.sessionType || "").toLowerCase();
  return raw.includes("group") ? "group" : "dm";
};

/** Chuẩn hóa hội thoại: type "dm" | "group"; id nhóm bỏ tiền tố "group-". */
export const normalizeSession = (session) => {
  if (!session) return session;
  const type = getType(session);
  const originalSessionId = session.sessionId || session.id || session.groupId;
  const sessionId = type === "group" ? String(originalSessionId || "").replace(/^group-/, "").trim() : String(originalSessionId || "").trim();
  if (!sessionId) return null;
  return { ...session, type, sessionId, originalSessionId, groupId: type === "group" ? sessionId : session.groupId };
};

// Khi trùng hội thoại, ưu tiên bản có tin nhắn cuối mới hơn hoặc nhiều thông tin hơn.
const shouldReplace = (existing, incoming) => {
  if (incoming.lastMessage && !existing.lastMessage) return true;
  if (existing.lastMessage && !incoming.lastMessage) return false;
  if (incoming.lastMessageAt && existing.lastMessageAt) return new Date(incoming.lastMessageAt) > new Date(existing.lastMessageAt);
  return !!(incoming.lastMessage || incoming.otherDisplayName || incoming.groupName);
};

// API chỉ trả updatedAt của phiên chat; coi đó là giờ tin cuối khi phiên đã có tin nhắn.
const withLastMessageAt = (c) => ({ ...c, lastMessageAt: c.lastMessageAt ?? (c.lastMessage ? c.updatedAt : undefined) });

const mergeInto = (map, conversation, keepGroupName) => {
  const normalized = normalizeSession(conversation);
  if (!normalized) return;
  const key = `${normalized.type}-${normalized.sessionId}`;
  const existing = map.get(key);
  if (!existing || shouldReplace(existing, normalized)) {
    map.set(key, normalized);
    return;
  }
  map.set(key, {
    ...existing,
    ...normalized,
    lastMessage: existing.lastMessage || normalized.lastMessage,
    lastMessageAt: existing.lastMessageAt || normalized.lastMessageAt,
    ...(keepGroupName && { groupName: existing.groupName || normalized.groupName }),
  });
};

/**
 * Trang tin nhắn: danh sách hội thoại (nhắn riêng từ API chat, chat nhóm từ danh sách nhóm của tôi), lọc theo loại,
 * mở hội thoại; /messages/:userId mở (hoặc tạo) cuộc nhắn riêng với người đó.
 * Truyền handleNewMessage vào useChatWindow để cập nhật tin cuối trong danh sách.
 */
export const useMessagesPage = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const location = useLocation();
  const { userId: paramUserId } = useParams();
  const [selectedSession, setSelectedSession] = useState(null);
  const queryClient = useQueryClient();
  const [targetUserId, setTargetUserId] = useState(paramUserId || null);
  const [showChatView, setShowChatView] = useState(false);
  const [filter, setFilter] = useState("all");
  // Lời mở đầu soạn sẵn khi mở từ nơi khác (vd. trang Mentor), chỉ điền một lần cho đúng người được nhắn.
  const [draft, setDraft] = useState(() => (paramUserId && location.state?.draft ? { userId: paramUserId, text: location.state.draft } : null));

  const conversationsQuery = useQuery(chatQueries.conversations());
  useQueryError(conversationsQuery.error, (error) => logger.error("Không tải được danh sách hội thoại", error));
  const conversations = useMemo(() => conversationsQuery.data ?? [], [conversationsQuery.data]);
  const fetchConversations = () => queryClient.invalidateQueries({ queryKey: chatKeys.conversations() });

  useEffect(() => realtimeClient.on("MessageUpdated", (message) => {
    if (message?.isDeleted) queryClient.invalidateQueries({ queryKey: chatKeys.conversations() });
  }), [queryClient]);

  // Hội thoại nhóm: từ bộ đệm "nhóm của tôi" (dùng chung với các trang nhóm).
  const groupsQuery = useQuery({
    ...groupQueries.mine(),
    select: (list) =>
      list.map((g) => ({ sessionId: g.id || g.groupId, groupId: g.id || g.groupId, groupName: g.name || "Chat nhóm", type: "group" })),
  });
  const groupConversations = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);

  // /messages/:userId: mở hội thoại có sẵn hoặc tạo mới (chờ danh sách tải xong để không tạo trùng).
  useEffect(() => {
    if (!paramUserId || conversationsQuery.isLoading) return;
    const existing = conversations.find((conv) => conv.type === "dm" && conv.otherUserId === paramUserId);
    if (existing) {
      setSelectedSession(normalizeSession(existing));
      setShowChatView(true);
      return;
    }
    if (!String(paramUserId).trim()) return;
    chatApi
      .openDirectConversation(paramUserId)
      .then((res) => {
        if (!res?.data) return;
        setSelectedSession(normalizeSession({ otherUserId: paramUserId, ...res.data }));
        setShowChatView(true);
        fetchConversations();
      })
      .catch(() => setTargetUserId(paramUserId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramUserId, conversations, conversationsQuery.isLoading]);

  // Hội thoại nhóm lấy từ danh sách nhóm (kể cả nhóm mentor hướng dẫn). Bản nhóm trong API chat khóa theo id phiên chat
  // nên không gộp thẳng được; chỉ mượn tin cuối của nó, khớp theo groupId.
  const mergedConversations = useMemo(() => {
    const map = new Map();
    const groupSummaries = new Map();
    conversations.forEach((c) => {
      if (getType(c) !== "group") mergeInto(map, withLastMessageAt(c), false);
      else if (c.groupId) groupSummaries.set(String(c.groupId).toLowerCase(), withLastMessageAt(c));
    });
    groupConversations.forEach((g) => {
      const summary = groupSummaries.get(String(g.groupId).toLowerCase());
      mergeInto(map, summary ? { ...g, lastMessage: summary.lastMessage, lastMessageAt: summary.lastMessageAt } : g, true);
    });
    return [...map.values()];
  }, [conversations, groupConversations]);

  const filteredConversations = mergedConversations.filter((c) => filter === "all" || c.type === filter);

  const handleNewMessage = ({ sessionId, message }) => {
    if (!sessionId || !message) return;
    const patch = { lastMessage: message.content, lastMessageAt: message.createdAt || new Date().toISOString() };
    // Hội thoại nhóm mở theo groupId, còn bản trong bộ đệm khóa theo id phiên chat, nên so cả groupId.
    queryClient.setQueryData(chatKeys.conversations(), (prev) =>
      (prev || []).map((c) =>
        String(c.sessionId || c.id) === String(sessionId) || (c.groupId && String(c.groupId) === String(sessionId)) ? { ...c, ...patch } : c,
      ),
    );
    setSelectedSession((prev) => (prev && String(prev.sessionId || prev.id || prev.groupId) === String(sessionId) ? { ...prev, ...patch } : prev));
  };

  return {
    currentUser: userInfo,
    isMentorRoute: location.pathname.startsWith("/mentor"),
    conversations: filteredConversations,
    filter,
    setFilter,
    highlightedConversation: targetUserId ? mergedConversations.find((c) => c.otherUserId === targetUserId) : null,
    selectedSession,
    selectConversation: (conversation) => {
      setSelectedSession(normalizeSession(conversation));
      setShowChatView(true);
      setTargetUserId(null);
    },
    showChatView,
    backToList: () => setShowChatView(false),
    handleNewMessage,
    // Lời mở đầu cho hội thoại đang mở (nếu có); gọi consumeDraft sau khi đã điền vào ô nhập.
    initialDraft: draft && selectedSession?.otherUserId === draft.userId ? draft.text : "",
    consumeDraft: () => setDraft(null),
  };
};
