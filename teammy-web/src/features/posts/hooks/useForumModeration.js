import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { moderationApi } from "@/features/posts/api/moderationApi";
import { moderationKeys, moderationQueries } from "@/features/posts/api/moderationQueries";
import { suggestSanction } from "@/features/posts/utils/sanctionSuggestion";
import { todoKeys } from "@/features/todos/api/todoQueries";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY_TERM = { term: "", severity: "flag", language: "vi", isActive: true };

/** Danh sách từ ngữ kiểm duyệt: thêm, sửa một từ, hoặc nhập nhiều từ từ tệp Excel. */
export const useModerationTerms = () => {
  const client = useQueryClient();
  const terms = useQuery(moderationQueries.terms());
  const [term, setTerm] = useState(EMPTY_TERM);
  const [file, setFile] = useState(null);
  // Đổi key để ô chọn tệp trống lại sau khi nhập xong.
  const [fileKey, setFileKey] = useState(0);
  const [saving, setSaving] = useState(false);

  const run = async (action, success) => {
    setSaving(true);
    try {
      await action();
      await client.invalidateQueries({ queryKey: moderationKeys.terms() });
      notify.success(success);
      return true;
    } catch (error) {
      notifyError(error, "Không lưu được từ ngữ.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    terms: terms.data ?? [],
    isError: terms.isError,
    term,
    patch: (name, value) => setTerm((previous) => ({ ...previous, [name]: value })),
    edit: setTerm,
    cancelEdit: () => setTerm(EMPTY_TERM),
    fileKey,
    setFile,
    canImport: Boolean(file) && !saving,
    canSave: Boolean(term.term.trim()) && !saving,
    save: async () => {
      const { id, ...body } = term;
      if (await run(() => moderationApi.saveTerm(id, body), "Đã lưu từ ngữ.")) setTerm(EMPTY_TERM);
    },
    importFile: async () => {
      if (await run(() => moderationApi.importTerms(file), "Đã nhập từ ngữ.")) {
        setFile(null);
        setFileKey((key) => key + 1);
      }
    },
  };
};

/** Lịch sử cảnh cáo, khóa của một tài khoản và mở khóa sớm. */
export const useAccountSanctions = (userId) => {
  const client = useQueryClient();
  const sanctions = useQuery(moderationQueries.sanctions(userId));
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  return {
    sanctions: sanctions.data ?? [],
    isLoaded: sanctions.isSuccess,
    selected,
    reason,
    setReason,
    saving,
    open: (id) => {
      setSelected(id);
      setReason("");
    },
    close: () => setSelected(null),
    revoke: async () => {
      setSaving(true);
      try {
        await moderationApi.revoke(selected, reason);
        await client.invalidateQueries({ queryKey: moderationKeys.sanctions(userId) });
        setSelected(null);
        notify.success("Đã mở khóa tài khoản.");
      } catch (error) {
        notifyError(error, "Không mở được khóa.");
      } finally {
        setSaving(false);
      }
    },
  };
};

/** Lệnh khóa còn hiệu lực: chưa bị mở và chưa hết hạn (không có hạn là vĩnh viễn). */
export const isActiveLock = (item) => item.type === "lock" && !item.revokedAt && (!item.endsAt || new Date(item.endsAt) > new Date());

/**
 * Danh sách báo cáo vi phạm, lọc theo trạng thái, nguồn, tái phạm hoặc một tài khoản; xử lý một báo cáo.
 * Mở hộp thoại xử lý thì gợi ý mức phạt theo số lần tài khoản đã bị xử lý (suggestSanction).
 */
export const useModerationReports = (enabled) => {
  const client = useQueryClient();
  const [filter, setFilter] = useState({ status: "open", source: "", repeatOnly: false, page: 1 });
  const [userId, setUserId] = useState(null);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ resolution: "dismissed", reason: "", days: "3" });
  const [saving, setSaving] = useState(false);
  const reports = useQuery({ ...moderationQueries.reports({ ...filter, userId }), enabled });
  const prior = useAccountSanctions(target?.targetUserId);
  const suggestion = target?.targetUserId && prior.isLoaded ? suggestSanction(prior.sanctions.length) : null;

  // Áp gợi ý một lần khi dữ liệu xử phạt của tài khoản đã tải; sau đó moderator tự đổi.
  const [appliedFor, setAppliedFor] = useState(null);
  if (target && suggestion?.resolution && appliedFor !== target.id) {
    setAppliedFor(target.id);
    setForm((previous) => ({ ...previous, resolution: suggestion.resolution, days: suggestion.days }));
  }

  const daysInvalid = form.resolution === "locked" && form.days !== ""
    && (!Number.isInteger(Number(form.days)) || Number(form.days) < 1 || Number(form.days) > 365);

  return {
    reports: reports.data,
    isPending: reports.isPending,
    isError: reports.isError,
    filter,
    updateFilter: (name, value) => setFilter((previous) => ({ ...previous, [name]: value, page: name === "page" ? value : 1 })),
    userId,
    showAccount: (id) => {
      setUserId(id);
      setFilter((previous) => ({ ...previous, status: "", page: 1 }));
    },
    clearAccount: () => {
      setUserId(null);
      setFilter((previous) => ({ ...previous, page: 1 }));
    },
    target,
    open: (report) => {
      setTarget(report);
      setAppliedFor(null);
      setForm({ resolution: "dismissed", reason: "", days: "3" });
    },
    close: () => setTarget(null),
    form,
    setField: (name, value) => setForm((previous) => ({ ...previous, [name]: value })),
    suggestion,
    canResolve: Boolean(form.reason.trim()) && !daysInvalid && !saving,
    resolve: async () => {
      setSaving(true);
      try {
        const lockDays = form.resolution === "locked" && form.days !== "" ? Number(form.days) : null;
        await moderationApi.resolve(target.id, { resolution: form.resolution, reason: form.reason, lockDays });
        await Promise.all([moderationKeys.reports(), moderationKeys.sanctions(target.targetUserId), todoKeys.all()]
          .map((queryKey) => client.invalidateQueries({ queryKey })));
        setTarget(null);
        notify.success("Đã xử lý báo cáo.");
      } catch (error) {
        notifyError(error, "Không xử lý được báo cáo.");
      } finally {
        setSaving(false);
      }
    },
  };
};
