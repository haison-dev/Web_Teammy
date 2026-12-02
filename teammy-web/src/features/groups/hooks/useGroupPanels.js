import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { userApi } from "@/features/users/api/userApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { boardApi } from "@/features/workspace/api/boardApi";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";

/**
 * Mời thành viên vào nhóm: tìm người dùng theo email (chờ 300ms sau khi gõ), bỏ người đã có nhóm trong học kỳ,
 * chọn một người rồi gửi lời mời.
 */
export const useAddMember = ({ open, groupId, onAdd, onClose }) => {
  const { t } = useTranslation();
  const [query, setQueryState] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const searchSeqRef = useRef(0);
  const skipSearchRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setQueryState("");
    setResults([]);
    setSelected(null);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return undefined;
    }
    const value = query.trim();
    if (!value) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    const seq = ++searchSeqRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await userApi.list({ email: value });
        if (seq !== searchSeqRef.current) return;
        setResults(
          (Array.isArray(res.data) ? res.data : [])
            .filter((u) => u.hasGroupInSemester !== true)
            .map((u) => ({ userId: u.userId, name: u.displayName, email: u.email, photoURL: u.avatarUrl })),
        );
      } catch {
        if (seq === searchSeqRef.current) setResults([]);
      } finally {
        if (seq === searchSeqRef.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, open]);

  const invite = async () => {
    if (!selected) {
      notify.info(t("pleaseSelectUser") || "Please select a user first");
      return;
    }
    if (!groupId) {
      notify.info(t("missingGroupId") || "Missing group id");
      return;
    }
    setLoading(true);
    try {
      await groupApi.inviteMember(groupId, { userId: selected.userId });
      onAdd?.(selected);
      notify.success(t("inviteSent") || "Invitation sent");
      onClose?.();
    } catch (error) {
      const message = getErrorMessage(error);
      notify.info(typeof message === "string" && message ? message : t("inviteFailed") || "Failed to send invitation");
    } finally {
      setLoading(false);
    }
  };

  return {
    query,
    setQuery: (value) => {
      setQueryState(value);
      setSelected(null);
    },
    loading,
    results,
    selected,
    select: (user) => {
      skipSearchRef.current = true;
      setSelected(user);
      setQueryState(user.email);
      setResults([]);
    },
    invite,
  };
};

/** Tệp chung của nhóm: tải lên (kèm mô tả) và xóa. onChanged được gọi để tải lại danh sách. */
export const useGroupFiles = ({ groupId, onChanged, readOnly = false }) => {
  const { t } = useTranslation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState(null);

  const upload = async () => {
    if (readOnly) return;
    if (!selectedFile) {
      notify.info(t("validationError") || "Validation error", t("pleaseSelectFile") || "Please select a file");
      return;
    }
    if (!groupId) {
      notify.info(t("error") || "Error", t("groupIdRequired") || "Group ID is required");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (description.trim()) formData.append("description", description.trim());
      await boardApi.uploadFile(groupId, formData);
      notify.success(t("success") || "Success", t("fileUploadedSuccess") || "File uploaded successfully");
      setUploadOpen(false);
      setDescription("");
      setSelectedFile(null);
      onChanged?.();
    } catch (error) {
      notify.info(t("uploadFailed") || "Upload failed", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (file) => {
    if (readOnly || !file) return;
    const ok = await confirm({ title: t("confirmDeleteFile") || "Delete this file?", content: file.name, okText: t("delete") || "Delete", danger: true });
    if (!ok) return;
    setDeletingFileId(file.id);
    try {
      await boardApi.removeFile(groupId, file.id);
      notify.success(t("success") || "Success", t("fileDeletedSuccess") || "File deleted successfully");
      onChanged?.();
    } catch (error) {
      notify.info(t("deleteFailed") || "Delete failed", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again");
    } finally {
      setDeletingFileId(null);
    }
  };

  return {
    uploadOpen,
    openUpload: () => {
      if (readOnly) return;
      setDescription("");
      setSelectedFile(null);
      setUploadOpen(true);
    },
    closeUpload: () => setUploadOpen(false),
    description,
    setDescription,
    selectedFile,
    setSelectedFile,
    uploading,
    upload,
    deletingFileId,
    remove,
  };
};

/** Bài tuyển thành viên của một nhóm. */
export const useGroupPosts = (groupId) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchPosts = async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await recruitmentPostApi.listByGroup(groupId);
      setPosts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      logger.error("Failed to fetch group posts:", err);
      setError(err?.message || "Failed to load posts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  return { posts, loading, error, retry: fetchPosts };
};
