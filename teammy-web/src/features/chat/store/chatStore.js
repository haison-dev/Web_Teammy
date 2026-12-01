import { create } from "zustand";

// Mỗi nhánh có dạng { [khóaNgoài]: { [userId]: giá trị } }.
const setEntry = (map, key, userId, value) => ({
  ...map,
  [key]: { ...map[key], [userId]: value },
});

const removeEntry = (map, key, userId) => {
  if (!map[key]?.[userId]) return map;
  const rest = { ...map[key] };
  delete rest[userId];
  return { ...map, [key]: rest };
};

export const useChatStore = create((set) => ({
  messages: {}, // { [sessionId]: tin nhắn[] }
  typingUsers: {}, // { [sessionId]: { [userId]: tên hiển thị } }
  sessionPresence: {}, // { [sessionId]: { [userId]: { displayName, status } } }
  groupPresence: {}, // { [groupId]: { [userId]: { displayName, status } } }

  setMessages: (sessionId, messages) =>
    set((state) => ({ messages: { ...state.messages, [sessionId]: messages } })),
  addMessage: (sessionId, message) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: [...(state.messages[sessionId] ?? []), message],
      },
    })),

  setTypingUser: (sessionId, userId, displayName) =>
    set((state) => ({
      typingUsers: setEntry(state.typingUsers, sessionId, userId, displayName),
    })),
  removeTypingUser: (sessionId, userId) =>
    set((state) => ({ typingUsers: removeEntry(state.typingUsers, sessionId, userId) })),

  setSessionPresence: (sessionId, userId, presence) =>
    set((state) => ({
      sessionPresence: setEntry(state.sessionPresence, sessionId, userId, presence),
    })),
  removeSessionPresence: (sessionId, userId) =>
    set((state) => ({
      sessionPresence: removeEntry(state.sessionPresence, sessionId, userId),
    })),

  setGroupPresence: (groupId, userId, presence) =>
    set((state) => ({
      groupPresence: setEntry(state.groupPresence, groupId, userId, presence),
    })),
  removeGroupPresence: (groupId, userId) =>
    set((state) => ({ groupPresence: removeEntry(state.groupPresence, groupId, userId) })),
}));
