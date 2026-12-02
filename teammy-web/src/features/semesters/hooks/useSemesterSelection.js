import { useState } from "react";
import { useSemesters } from "@/features/semesters/hooks/useSemesters";

/** Danh sách học kỳ kèm học kỳ đang chọn; mặc định là học kỳ đang hoạt động. */
export const useSemesterSelection = ({ onError } = {}) => {
  const { semesters, isLoading } = useSemesters({ onError });
  const [chosenId, setSelectedSemesterId] = useState(null);

  const defaultId =
    (semesters.find((semester) => semester.isActive) ?? semesters[0])?.semesterId ?? null;

  return {
    semesters,
    isLoading,
    selectedSemesterId: chosenId ?? defaultId,
    setSelectedSemesterId,
  };
};
