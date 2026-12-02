import { useEffect, useRef, useState } from "react";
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
      notify.info("Vui lòng chọn người dùng");
      return;
    }
    if (!groupId) {
      notify.info("ID nhóm bị thiếu");
      return;
    }
    setLoading(true);
    try {
      await groupApi.inviteMember(groupId, { userId: selected.userId });
      onAdd?.(selected);
      notify.success("Lời mời đã gửi");
      onClose?.();
    } catch (error) {
      const message = getErrorMessage(error);
      notify.info(typeof message === "string" && message ? message : "Không thể gửi lời mời");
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
  const [uploadOpen, setUploadOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState(null);

  const upload = async () => {
    if (readOnly) return;
    if (!selectedFile) {
      notify.info("Lỗi xác thực", "Vui lòng chọn một file");
      return;
    }
    if (!groupId) {
      notify.info("Lỗi", "Cần có ID nhóm");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (description.trim()) formData.append("description", description.trim());
      await boardApi.uploadFile(groupId, formData);
      notify.success("Thành công", "Tải file lên thành công");
      setUploadOpen(false);
      setDescription("");
      setSelectedFile(null);
      onChanged?.();
    } catch (error) {
      notify.info("Tải lên thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (file) => {
    if (readOnly || !file) return;
    const ok = await confirm({ title: "Xóa tệp này?", content: file.name, okText: "Xóa", danger: true });
    if (!ok) return;
    setDeletingFileId(file.id);
    try {
      await boardApi.removeFile(groupId, file.id);
      notify.success("Thành công", "Xóa file thành công");
      onChanged?.();
    } catch (error) {
      notify.info("Xóa thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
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
