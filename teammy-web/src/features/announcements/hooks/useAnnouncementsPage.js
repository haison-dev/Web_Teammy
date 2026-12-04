import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { announcementApi } from "@/features/announcements/api/announcementApi";
import { announcementQueries } from "@/features/announcements/api/announcementQueries";
import { useAuthStore } from "@/features/auth/store/authStore";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { confirm, notify } from "@/shared/feedback/feedbackStore";
import { useRealtimeEvent } from "@/shared/realtime/useRealtime";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY = { title: "", content: "", groupId: "" };

export function useAnnouncementsPage(scope) {
  const userId = useAuthStore((state) => state.userInfo?.userId);
  const canSendGlobal = usePermission("announcements.global");
  const canSendGroup = usePermission("announcements.own_groups");
  const canSend = scope === "global" ? canSendGlobal : scope === "group" && canSendGroup;
  const chooseGroup = canSend && scope === "group";
  const groupsQuery = useQuery({ ...groupQueries.mine(), enabled: chooseGroup });
  const groups = (groupsQuery.data ?? []).filter((group) =>
    group.mentors?.some((mentor) => mentor.userId === userId),
  );
  const inboxOptions = announcementQueries.inbox(userId);
  const inbox = useQuery(inboxOptions);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(EMPTY);
  const [sending, setSending] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: inboxOptions.queryKey });
  useRealtimeEvent("AnnouncementCreated", refresh);
  useRealtimeEvent("Reconnected", refresh);

  const selectedGroup = groups.find((group) => group.id === draft.groupId);
  const canSubmit = Boolean(canSend && draft.title.trim() && draft.content.trim() && (!chooseGroup || selectedGroup));
  const send = async (event) => {
    event.preventDefault();
    if (!canSubmit || sending) return;
    setSending(true);
    try {
      const accepted = await confirm({
        title: "Gửi thông báo?",
        content: selectedGroup ? `Thông báo sẽ được gửi tới nhóm ${selectedGroup.name}.` : "Thông báo sẽ được gửi tới toàn hệ thống.",
        okText: "Gửi thông báo",
        cancelText: "Hủy",
      });
      if (!accepted) return;
      await announcementApi.create({
        scope,
        title: draft.title.trim(),
        content: draft.content.trim(),
        pinned: false,
        ...(selectedGroup ? { targetGroupIds: [selectedGroup.id] } : {}),
      });
      notify.success("Đã gửi thông báo.");
      setDraft(EMPTY);
      await refresh();
    } catch (error) {
      notifyError(error, "Không thể gửi thông báo.");
    } finally {
      setSending(false);
    }
  };

  return {
    inbox,
    canSend,
    chooseGroup,
    groups,
    groupsQuery,
    draft,
    setField: (field, value) => setDraft((previous) => ({ ...previous, [field]: value })),
    canSubmit,
    sending,
    send,
  };
}
