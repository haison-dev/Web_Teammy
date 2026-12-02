import { useState } from "react";
import { useFormState } from "@/shared/hooks/useFormState";

const MAX_POSITION = 1000;

/**
 * Form thêm cột vào bảng công việc: tên cột (bắt buộc) và vị trí 0..1000 (mặc định cuối bảng).
 * @param createColumn  Hàm của useKanbanBoard nhận { columnName, position }.
 * @param columnCount   Số cột hiện có, dùng làm vị trí mặc định.
 */
export const useColumnForm = ({ createColumn, columnCount = 0 }) => {
  const [open, setOpen] = useState(false);
  const form = useFormState({
    initialValues: { columnName: "", position: "" },
    rules: {
      columnName: [{ required: true, message: "Vui lòng nhập tên cột" }],
      position: [
        {
          validator: (value) => {
            if (value === undefined || value === null || value === "") return undefined;
            const num = Number(value);
            if (Number.isNaN(num)) return "Vị trí phải là một số";
            if (num < 0) return "Vị trí phải lớn hơn hoặc bằng 0";
            if (num > MAX_POSITION) return "Vị trí phải nhỏ hơn hoặc bằng 1000";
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
