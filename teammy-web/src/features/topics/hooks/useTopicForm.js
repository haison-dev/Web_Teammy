import { useEffect, useMemo, useState } from "react";
import { majorApi } from "@/features/catalog/api/majorApi";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { topicApi } from "@/features/topics/api/topicApi";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";

export const TOPIC_STATUSES = ["open", "closed"];
export const REGISTRATION_FILE_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeTitle = (value = "") => value.trim().replace(/\s+/g, " ").toLowerCase();

/** Tách danh sách email mentor nhập tự do (phân cách bằng , ; | hoặc xuống dòng). */
export const parseMentorEmails = (value = "") =>
  String(value)
    .split(/[,;|\n]+/g)
    .map((email) => email.trim())
    .filter(Boolean);

const EMPTY = { title: "", description: "", majorId: undefined, semesterId: undefined, status: "open", mentorEmails: "", registrationFile: null };

/**
 * Form thêm hoặc sửa đề tài (moderator). Có `topic` thì là sửa.
 * Trường: title, description, majorId, semesterId, status, mentorEmails (chuỗi), registrationFile.
 * registrationFile: File mới chọn, hoặc { name, url } của tệp đã có (khi sửa). Thêm mới bắt buộc có tệp
 * và chỉ được tạo trong học kỳ đang hoạt động. Tên đề tài không được trùng trong cùng học kỳ.
 */
export const useTopicForm = ({ open, topic, onClose, onSuccess }) => {
  const isEdit = Boolean(topic);
  const [submitting, setSubmitting] = useState(false);
  const [majors, setMajors] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [existingTopics, setExistingTopics] = useState([]);
  const [topicDetail, setTopicDetail] = useState(null);
  const currentTopicId = topicDetail?.topicId || topic?.topicId;

  const findDuplicate = (title, semesterId) => {
    if (!title || !title.trim() || !semesterId) return undefined;
    const normalized = normalizeTitle(title);
    return existingTopics.find(
      (item) =>
        String(item.semesterId) === String(semesterId) &&
        normalizeTitle(item.title || item.topicName || item.name || "") === normalized &&
        String(item.topicId || item.id) !== String(currentTopicId),
    );
  };
  const titleExists = "Tiêu đề chủ đề đã tồn tại trong học kỳ này";

  const form = useFormState({
    initialValues: EMPTY,
    rules: {
      title: [
        { required: true, message: "Vui lòng nhập tiêu đề" },
        { validator: (value, values) => (findDuplicate(value, values.semesterId) ? titleExists : undefined) },
      ],
      description: [{ required: true, message: "Vui lòng nhập mô tả" }],
      majorId: [{ required: true, message: "Vui lòng chọn ngành" }],
      semesterId: [{ required: true, message: "Vui lòng chọn học kỳ" }],
      mentorEmails: [
        { required: true, message: "Vui lòng nhập email mentor" },
        {
          validator: (value) =>
            parseMentorEmails(value).some((email) => !EMAIL_PATTERN.test(email))
              ? "Vui lòng nhập email mentor hợp lệ."
              : undefined,
        },
      ],
      registrationFile: isEdit ? [] : [{ required: true, message: "Vui lòng nhập tập" }],
    },
  });

  const activeSemester = useMemo(() => semesters.find((s) => s.isActive), [semesters]);

  // Tải chuyên ngành, học kỳ và danh sách đề tài (để kiểm tra trùng tên) mỗi khi mở.
  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const [majorsRes, semestersRes, topicsRes] = await Promise.all([
          majorApi.list(),
          semesterApi.list(),
          topicApi.list({ pageSize: 1000 }),
        ]);
        const semestersData = semestersRes?.data || [];
        setMajors(majorsRes?.data || []);
        setSemesters(semestersData);
        setExistingTopics(toList(topicsRes?.data));
        const active = semestersData.find((s) => s.isActive);
        if (!isEdit && !form.getFieldValue("semesterId") && active?.semesterId) {
          form.setFieldsValue({ semesterId: active.semesterId });
        }
      } catch {
        notify.error("Tải dữ liệu thất bại");
      }
    })();
    // Chỉ tải khi mở.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Khi sửa: lấy chi tiết đề tài rồi điền vào form.
  useEffect(() => {
    if (!open || !topic?.topicId) return;
    topicApi
      .getById(topic.topicId)
      .then((res) => setTopicDetail(res.data))
      .catch(() => setTopicDetail(topic));
  }, [open, topic]);

  useEffect(() => {
    const data = topicDetail || topic;
    if (!open || !data) return;
    const mentorEmails = Array.isArray(data.mentorEmails)
      ? data.mentorEmails
      : Array.isArray(data.mentors)
        ? data.mentors.map((m) => m.email || m.mentorEmail).filter(Boolean)
        : [];
    const file = data.registrationFile;
    form.resetFields({
      title: data.title,
      description: data.description,
      majorId: data.majorId,
      semesterId: data.semesterId,
      status: data.status,
      mentorEmails: mentorEmails.join(", "),
      registrationFile: file && typeof file === "object" && file.fileUrl ? { name: file.fileName || "Existing File", url: file.fileUrl } : null,
    });
    // Điền lại khi dữ liệu đề tài đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, topicDetail, topic]);

  const resetForCreate = () => form.resetFields({ ...EMPTY, semesterId: activeSemester?.semesterId });

  const submit = async () => {
    try {
      const values = await form.validateFields();
      if (!isEdit && !semesters.find((s) => s.semesterId === values.semesterId)?.isActive) {
        notify.error(
          "Học kỳ chưa được kích hoạt",
          "Chỉ được tạo chủ đề trong học kỳ đang hoạt động.",
        );
        return;
      }
      if (findDuplicate(values.title, values.semesterId)) {
        form.setErrors({ title: titleExists });
        return;
      }

      setSubmitting(true);
      const formData = new FormData();
      formData.append("SemesterId", values.semesterId);
      formData.append("MajorId", values.majorId);
      formData.append("Title", values.title);
      formData.append("Description", values.description);
      formData.append("Status", values.status || "open");
      parseMentorEmails(values.mentorEmails).forEach((email) => formData.append("MentorEmails", email));
      // Chỉ gửi tệp khi người dùng chọn tệp mới.
      if (values.registrationFile instanceof File) formData.append("RegistrationFile", values.registrationFile);

      if (isEdit) {
        await topicApi.update(topic.topicId, formData);
        notify.success("Cập nhật chủ đề thành công");
      } else {
        await topicApi.create(formData);
        notify.success("Tạo chủ đề thành công");
        resetForCreate();
      }
      onSuccess?.();
      onClose?.();
    } catch (error) {
      if (isValidationError(error)) return;
      const apiMessage = getErrorMessage(error);
      // Backend trả 409 khi tên đề tài bị trùng trong học kỳ.
      if (error?.status === 409 && apiMessage.startsWith("Tên đề tài")) {
        form.setErrors({ title: apiMessage });
        return;
      }
      notify.error(
        isEdit ? "Không thể cập nhật chủ đề" : "Không thể tạo chủ đề",
        apiMessage,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = () => {
    if (isEdit) form.resetFields(EMPTY);
    else resetForCreate();
    onClose?.();
  };

  return { mode: isEdit ? "edit" : "create", form, majors, semesters, submitting, submit, cancel };
};
