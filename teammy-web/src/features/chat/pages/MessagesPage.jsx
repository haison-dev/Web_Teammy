import Guide from "@/shared/components/ui/Guide";
import { GUIDES } from "@/shared/constants/guides";
import Avatar from "@/shared/components/Avatar";
import { useEffect, useRef } from "react";
import { ArrowLeft, MessageSquare, Send, Users } from "lucide-react";
import { useMessagesPage } from "@/features/chat/hooks/useMessagesPage";
import { useChatWindow } from "@/features/chat/hooks/useChatWindow";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Trang tin nhắn kiểu Messenger: danh sách hội thoại (trái), khung trò chuyện (phải).
// Màn hình hẹp hiện một cột, chuyển qua lại bằng nút quay lại. Logic: useMessagesPage, useChatWindow.

const FILTER_LABELS = { all: "Tất cả", dm: "Trực tiếp", group: "Nhóm" };

const conversationName = (c) => (c.type === "group" ? c.groupName : c.otherDisplayName) || "Cuộc trò chuyện";

const clock = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
};

function ChatAvatar({ name, group, online, size = "lg" }) {
  return (
    <span className="relative shrink-0">
      {group ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-white dark:bg-amber-600">
          <Users size={20} />
        </span>
      ) : (
        <Avatar name={name} size={size} />
      )}
      {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />}
    </span>
  );
}

function ConversationList({ page }) {
  return (
    <aside className="flex min-h-0 flex-col border border-line md:border-r">
      <div className="border-b border-line p-4">
        <h1 className="font-display text-xl font-bold text-ink">Tin nhắn</h1>
        <Guide content={GUIDES.messages} align="start" />
        <div className="mt-3 flex gap-2">
          {["all", "dm", "group"].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => page.setFilter(f)}
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                page.filter === f
                  ? "border-brand-400 bg-brand-500 text-white dark:border-brand-400 dark:bg-brand-500"
                  : "border-line-strong text-ink-soft hover:bg-sunken dark:text-ink-faint"
              }`}
            >
              {FILTER_LABELS[f]}
            </button>
          ))}
        </div>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {page.conversations.length === 0 && (
          <li className="flex flex-col items-center gap-2 px-4 py-12 text-center">
            <span className="icon-tile h-11 w-11 bg-sunken text-ink-faint dark:text-ink-faint">
              <MessageSquare size={20} />
            </span>
            <p className="font-semibold text-ink">Chưa có cuộc trò chuyệnào</p>
            <p className="text-sm text-ink-faint dark:text-ink-faint">
              {page.isMentorRoute ? "Mở hồ sơ sinh viên để nhắn riêng, hoặc chọn nhóm bạn hướng dẫn." : "Nhắn từ hồ sơ của một người hoặc chọn nhóm của bạn."}
            </p>
          </li>
        )}
        {page.conversations.map((c) => {
          const active = page.selectedSession && page.selectedSession.type === c.type && page.selectedSession.sessionId === c.sessionId;
          const highlighted = page.highlightedConversation && page.highlightedConversation.sessionId === c.sessionId;
          const name = conversationName(c);
          return (
            <li key={`${c.type}-${c.sessionId}`}>
              <button
                type="button"
                onClick={() => page.selectConversation(c)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                  active ? "bg-brand-50 dark:bg-brand-500/15" : highlighted ? "bg-amber-50 dark:bg-amber-950/40" : "hover:bg-sunken"
                }`}
              >
                <ChatAvatar name={name} group={c.type === "group"} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-semibold text-ink">{name}</span>
                    {c.lastMessageAt && <span className="shrink-0 text-xs text-ink-faint">{timeAgoFrom(c.lastMessageAt)}</span>}
                  </span>
                  <span className="block truncate text-sm text-ink-faint dark:text-ink-faint">{c.lastMessage || "Chưa có tin nhắn"}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function ChatPane({ page }) {
  const chat = useChatWindow({
    session: page.selectedSession,
    currentUser: page.currentUser,
    onNewMessage: page.handleNewMessage,
    initialDraft: page.initialDraft,
    onDraftUsed: page.consumeDraft,
  });
  const endRef = useRef(null);
  const myId = page.currentUser?.userId;
  const typing = Object.values(chat.typingUsers);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [chat.messages.length, typing.length, page.selectedSession?.sessionId]);

  return (
    <section className="flex min-h-0 flex-col">
      {/* Đầu khung */}
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button
          type="button"
          onClick={page.backToList}
          className="rounded-full p-2 text-ink-soft hover:bg-sunken md:hidden dark:text-ink-faint"
          aria-label="Quay lại danh sách"
        >
          <ArrowLeft size={18} />
        </button>
        <ChatAvatar name={chat.title} group={chat.isGroupSession} online={chat.dmUserStatus === "online"} />
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-bold text-ink">{chat.title}</h2>
          <p className="text-xs text-ink-faint dark:text-ink-faint">
            {chat.isGroupSession ? `Nhóm · ${chat.onlineCount} đang trực tuyến` : chat.dmUserStatus === "online" ? "Đang trực tuyến" : chat.subtitle}
          </p>
        </div>
      </header>

      {/* Tin nhắn */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-sunken px-4 py-5">
        {chat.loading && chat.messages.length === 0 && <p className="text-center text-sm text-ink-faint">Đang tải tin nhắn...</p>}
        {!chat.loading && chat.messages.length === 0 && <p className="py-10 text-center text-sm text-ink-faint dark:text-ink-faint">Hãy gửi lời chào đầu tiên.</p>}
        <ul className="space-y-1.5">
          {chat.messages.map((m, i) => {
            const mine = m.senderId === myId;
            const prev = chat.messages[i - 1];
            const next = chat.messages[i + 1];
            const newSender = !prev || prev.senderId !== m.senderId;
            return (
              <li key={m.messageId} className={`flex flex-col ${mine ? "items-end" : "items-start"} ${newSender && i > 0 ? "pt-3" : ""}`}>
                {chat.isGroupSession && !mine && newSender && (
                  <span className="mb-1 ml-1 text-xs font-semibold text-ink-faint dark:text-ink-faint">{m.senderDisplayName}</span>
                )}
                <div
                  className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-[15px] leading-6 ${
                    mine
                      ? "rounded-br-md bg-brand-500 text-white dark:bg-brand-500"
                      : "rounded-bl-md border border-line bg-surface text-ink"
                  }`}
                >
                  {m.content}
                </div>
                {(!next || next.senderId !== m.senderId) && <span className="mt-0.5 px-1 text-[11px] text-ink-faint">{clock(m.createdAt)}</span>}
              </li>
            );
          })}
        </ul>
        {typing.length > 0 && <p className="mt-3 text-xs italic text-ink-faint dark:text-ink-faint">{typing.join(", ")} đang nhập...</p>}
        <div ref={endRef} />
      </div>

      {/* Ô nhập */}
      <div className="flex items-end gap-2 border-t border-line p-3">
        <textarea
          rows={1}
          placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)"
          className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-2xl border border-line-strong bg-surface px-4 py-2.5 text-[15px] text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
          {...chat.bindInput}
        />
        <button
          type="button"
          onClick={chat.send}
          disabled={chat.sending || !chat.input.trim()}
          className="btn-primary h-11 w-11 shrink-0 rounded-full p-0 disabled:opacity-50"
          aria-label="Gửi"
        >
          <Send size={18} />
        </button>
      </div>
    </section>
  );
}

function EmptyPane({ mentor }) {
  return (
    <section className="hidden flex flex-col items-center justify-center gap-3 bg-sunken px-6 text-center md:flex">
      <span className="icon-tile h-16 w-16 rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
        <MessageSquare size={28} />
      </span>
      <p className="font-display text-xl font-bold text-ink">Chọn một cuộc trò chuyện</p>
      <p className="max-w-sm text-sm leading-6 text-ink-faint dark:text-ink-faint">
        {mentor ? "Trao đổi với sinh viên hoặcác nhóm bạn đang hướng dẫn." : "Nhắn riêng với bạn bè, mentor hoặc trao đổi trong nhóm của bạn."}
      </p>
    </section>
  );
}

export default function MessagesPage() {
  const page = useMessagesPage();
  const showChat = page.selectedSession && page.showChatView;

  return (
    <div className={page.isMentorRoute ? "h-[calc(100dvh-9rem)] min-h-[480px] p-4 sm:p-6 md:h-full" : "mx-auto h-[calc(100vh-11rem)] min-h-[480px] max-w-6xl"}>
      <div className="card-raised grid h-full overflow-hidden md:grid-cols-[22rem_minmax(0,1fr)] lg:grid-cols-[24rem_minmax(0,1fr)]">
        <div className={`min-h-0 ${showChat ? "hidden md:grid" : "grid"} grid-rows-1`}>
          <ConversationList page={page} />
        </div>
        {page.selectedSession ? (
          <div className={`min-h-0 ${showChat ? "grid" : "hidden md:grid"} grid-rows-1`}>
            <ChatPane page={page} />
          </div>
        ) : (
          <EmptyPane mentor={page.isMentorRoute} />
        )}
      </div>
    </div>
  );
}
