import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { userQueries } from "@/features/users/api/userQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

const NO_RESULTS = [];

/**
 * Mời thành viên vào nhóm: tìm người dùng theo email (chờ 300ms sau khi gõ), bỏ người đã có nhóm trong học kỳ,
 * chọn một người rồi gửi lời mời. Kết quả tìm được lưu đệm theo email.
 */
export const useAddMember = ({ open, groupId, onAdd, onClose }) => {
  const [query, setQueryState] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState(null);
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQueryState("");
    setDebounced("");
    setSelected(null);
  }, [open]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const search = useQuery({
    ...userQueries.search({ email: debounced }),
    enabled: open && Boolean(debounced) && !selected,
    select: (list) =>
      list
        .filter((u) => u.hasGroupInSemester !== true)
        .map((u) => ({ userId: u.userId, name: u.displayName, email: u.email, photoURL: u.avatarUrl })),
  });

  const invite = async () => {
    if (!selected) {
      notify.info("Vui lòng chọn người dùng");
      return;
    }
    if (!groupId) {
      notify.info("ID nhóm bị thiếu");
      return;
    }
    setInviting(true);
    try {
      await groupApi.inviteMember(groupId, { userId: selected.userId });
      onAdd?.(selected);
      notify.success("Lời mời đã gửi");
      onClose?.();
    } catch (error) {
      const message = getErrorMessage(error);
      notify.info(typeof message === "string" && message ? message : "Không thể gửi lời mời");
    } finally {
      setInviting(false);
    }
  };

  const hasQuery = Boolean(query.trim()) && !selected;

  return {
    query,
    setQuery: (value) => {
      setQueryState(value);
      setSelected(null);
    },
    loading: inviting || (hasQuery && (search.isFetching || query.trim() !== debounced)),
    results: hasQuery ? (search.data ?? NO_RESULTS) : NO_RESULTS,
    selected,
    select: (user) => {
      setSelected(user);
      setQueryState(user.email);
    },
    invite,
  };
};
