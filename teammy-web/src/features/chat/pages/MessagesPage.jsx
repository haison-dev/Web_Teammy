import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMessagesPage } from "@/features/chat/hooks/useMessagesPage";
import { useChatWindow } from "@/features/chat/hooks/useChatWindow";

// Giao diện tạm, đủ để nhắn tin. Logic: useMessagesPage, useChatWindow.
export default function MessagesPage() {
  const page = useMessagesPage();
  const chat = useChatWindow({ session: page.selectedSession, currentUser: page.currentUser, onNewMessage: page.handleNewMessage });

  return (
    <div className="flex h-full">
      <ul className="w-64 border-r p-2 text-sm">
        {page.conversations.map((c) => (
          <li key={`${c.type}-${c.sessionId}`}>
            <button type="button" className="w-full p-1 text-left" onClick={() => page.selectConversation(c)}>
              {c.type === "group" ? c.groupName : c.otherDisplayName || "Chat"}
            </button>
          </li>
        ))}
      </ul>
      <section className="flex flex-1 flex-col p-2">
        {page.selectedSession ? (
          <>
            <h2 className="font-semibold">{chat.title}</h2>
            <ul className="flex-1 overflow-y-auto text-sm">
              {chat.messages.map((m) => (
                <li key={m.messageId}>
                  <b>{m.senderDisplayName}:</b> {m.content}
                </li>
              ))}
            </ul>
            <textarea className="rounded border p-1" rows={2} {...chat.bindInput} />
          </>
        ) : (
          <PagePlaceholder title="Messages" hook="useMessagesPage" data={page} />
        )}
      </section>
    </div>
  );
}
