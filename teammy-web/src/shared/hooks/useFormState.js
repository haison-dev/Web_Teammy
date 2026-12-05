import { useCallback, useMemo, useRef, useState } from "react";
import { isValidEmail } from "@/shared/utils/emailValidation";

/**
 * Quản lý giá trị và lỗi của form, không phụ thuộc thư viện UI.
 * API đặt tên giống FormInstance cũ (validateFields, setFieldsValue, resetFields...) để logic chuyển sang ít phải sửa.
 *
 * Quy tắc kiểm tra theo từng trường, ví dụ:
 *   { name: [{ required: true, message: "Nhập tên" }, { max: 100 }],
 *     email: [{ type: "email" }],
 *     endDate: [{ validator: (value, values) => (value < values.startDate ? "Phải sau ngày bắt đầu" : undefined) }] }
 *
 * Hỗ trợ: required, whitespace, min, max, len, pattern, type ("email" | "number" | "url"), validator.
 * validator trả chuỗi lỗi (hoặc Promise chuỗi lỗi); không có lỗi thì trả undefined.
 *
 * validateFields() trả Promise<values>; khi có lỗi thì reject { errorFields: [{ name, errors }], values }.
 * notifyError bỏ qua lỗi dạng này vì lỗi đã hiện tại ô nhập (form.errors).
 */

const isEmpty = (value) =>
  value === undefined ||
  value === null ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

const measure = (value) => {
  if (typeof value === "number") return value;
  if (typeof value === "string" || Array.isArray(value)) return value.length;
  return undefined;
};

const URL_PATTERN = /^https?:\/\/\S+$/i;

const checkRule = async (rule, value, values) => {
  if (rule.required && (isEmpty(value) || (rule.whitespace && typeof value === "string" && !value.trim()))) {
    return rule.message || "Vui lòng nhập trường này.";
  }
  if (rule.whitespace && typeof value === "string" && value.length > 0 && !value.trim()) {
    return rule.message || "Trường này không được để trống.";
  }
  if (isEmpty(value) && !rule.validator) return undefined;

  const size = measure(value);
  if (rule.len !== undefined && size !== undefined && size !== rule.len) {
    return rule.message || `Must be exactly ${rule.len}`;
  }
  if (rule.min !== undefined && size !== undefined && size < rule.min) {
    return rule.message || `Must be at least ${rule.min}`;
  }
  if (rule.max !== undefined && size !== undefined && size > rule.max) {
    return rule.message || `Must be at most ${rule.max}`;
  }
  if (rule.pattern && typeof value === "string" && !rule.pattern.test(value)) {
    return rule.message || "Sai định dạng.";
  }
  if (rule.type === "email" && typeof value === "string" && !isValidEmail(value)) {
    return rule.message || "Email không hợp lệ.";
  }
  if (rule.type === "url" && typeof value === "string" && !URL_PATTERN.test(value.trim())) {
    return rule.message || "Invalid URL";
  }
  if (rule.type === "number" && Number.isNaN(Number(value))) {
    return rule.message || "Phải là số.";
  }
  if (rule.validator) {
    try {
      const result = await rule.validator(value, values);
      if (typeof result === "string" && result) return result;
    } catch (error) {
      return error?.message || rule.message || "Giá trị không hợp lệ.";
    }
  }
  return undefined;
};

export const useFormState = ({ initialValues = {}, rules = {} } = {}) => {
  const initialRef = useRef(initialValues);
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  // Ref giữ giá trị mới nhất để validateFields ngay sau setFieldsValue vẫn đọc đúng.
  const valuesRef = useRef(initialValues);
  const [values, setValuesState] = useState(initialValues);
  const [errors, setErrors] = useState({});

  const commit = useCallback((next) => {
    valuesRef.current = next;
    setValuesState(next);
  }, []);

  const setFieldsValue = useCallback(
    (patch) => {
      commit({ ...valuesRef.current, ...patch });
      setErrors((prev) => {
        const next = { ...prev };
        Object.keys(patch).forEach((key) => delete next[key]);
        return next;
      });
    },
    [commit],
  );

  const setFieldValue = useCallback((name, value) => setFieldsValue({ [name]: value }), [setFieldsValue]);
  const getFieldValue = useCallback((name) => valuesRef.current[name], []);
  const getFieldsValue = useCallback(() => valuesRef.current, []);

  const resetFields = useCallback(
    (nextInitial) => {
      if (nextInitial) initialRef.current = nextInitial;
      commit(initialRef.current);
      setErrors({});
    },
    [commit],
  );

  const validateFields = useCallback(async (names) => {
    const current = valuesRef.current;
    const fieldNames = names ?? Object.keys(rulesRef.current);
    const found = {};
    for (const name of fieldNames) {
      for (const rule of rulesRef.current[name] ?? []) {
        const message = await checkRule(rule, current[name], current);
        if (message) {
          found[name] = message;
          break;
        }
      }
    }
    setErrors((prev) => {
      const next = { ...prev };
      fieldNames.forEach((name) => delete next[name]);
      return { ...next, ...found };
    });
    const errorFields = Object.entries(found).map(([name, message]) => ({ name: [name], errors: [message] }));
    if (errorFields.length) {
      const error = new Error("Dữ liệu chưa hợp lệ.");
      error.errorFields = errorFields;
      error.values = current;
      throw error;
    }
    return current;
  }, []);

  /** Gắn nhanh vào input: <input {...form.bind("name")} />. Checkbox dùng bind(name, "checkbox"). */
  const bind = useCallback(
    (name, kind) => ({
      name,
      ...(kind === "checkbox"
        ? { checked: !!values[name] }
        : { value: values[name] ?? "" }),
      onChange: (eventOrValue) => {
        const target = eventOrValue?.target;
        const next = target ? (kind === "checkbox" ? target.checked : target.value) : eventOrValue;
        setFieldValue(name, next);
      },
    }),
    [values, setFieldValue],
  );

  return useMemo(
    () => ({
      values,
      errors,
      setErrors,
      setFieldValue,
      setFieldsValue,
      getFieldValue,
      getFieldsValue,
      resetFields,
      validateFields,
      bind,
    }),
    [values, errors, setFieldValue, setFieldsValue, getFieldValue, getFieldsValue, resetFields, validateFields, bind],
  );
};

/** true khi lỗi là lỗi kiểm tra form (đã hiện tại ô nhập, không cần thông báo nổi). */
export const isValidationError = (error) => Array.isArray(error?.errorFields);
