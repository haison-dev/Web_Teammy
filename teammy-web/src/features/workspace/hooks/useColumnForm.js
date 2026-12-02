import { useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useFormState } from "@/shared/hooks/useFormState";

const MAX_POSITION = 1000;

/**
 * Form thêm cột vào bảng công việc: tên cột (bắt buộc) và vị trí 0..1000 (mặc định cuối bảng).
 * @param createColumn  Hàm của useKanbanBoard nhận { columnName, position }.
 * @param columnCount   Số cột hiện có, dùng làm vị trí mặc định.
 */
export const useColumnForm = ({ createColumn, columnCount = 0 }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const form = useFormState({
    initialValues: { columnName: "", position: "" },
    rules: {
      columnName: [{ required: true, message: t("pleaseEnterColumnName") || "Please enter column name" }],
      position: [
        {
          validator: (value) => {
            if (value === undefined || value === null || value === "") return undefined;
            const num = Number(value);
            if (Number.isNaN(num)) return t("positionMustBeNumber") || "Position must be a number";
            if (num < 0) return t("positionMustBePositive") || "Position must be greater than or equal to 0";
            if (num > MAX_POSITION) return t("positionTooLarge") || "Position must be less than or equal to 1000";
            return undefined;
          },
        },
      ],
    },
  });

  const openForm = () => {
    form.resetFields({ columnName: "", position: String(columnCount) });
    setOpen(true);
  };

  const submit = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    createColumn({ columnName: values.columnName, position: values.position === "" ? columnCount : Number(values.position) });
    setOpen(false);
  };

  return { open, openForm, close: () => setOpen(false), form, submit };
};
