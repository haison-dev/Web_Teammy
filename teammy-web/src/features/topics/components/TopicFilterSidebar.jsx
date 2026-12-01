import React, { useEffect, useState } from "react";
import { notification } from "antd";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useMajors } from "@/features/catalog/hooks/useMajors";

const TopicFilterSidebar = ({ onFilterChange }) => {
  const { t } = useTranslation();
  const { majors } = useMajors({
    onError: () =>
      notification.error({
        message: t("failedLoadMajors") || "Failed to load majors",
        description: t("couldNotLoadMajors") || "Could not load major categories",
      }),
  });
  const [selectedMajor, setSelectedMajor] = useState("all");

  useEffect(() => {
    if (onFilterChange) {
      onFilterChange({
        major: selectedMajor,
      });
    }
  }, [selectedMajor, onFilterChange]);

  return (
    <div className="!bg-white !rounded-2xl !shadow-md !border !border-gray-100 !p-7 !w-full !max-w-[340px] !mx-auto">
      {/* Title */}
      <h3 className="!text-lg !font-bold !text-gray-900 !mb-5">
        {t("filters") || "Filters"}
      </h3>

      <hr className="!border-gray-200 !my-5" />

      {/* Major */}
      <div className="!mb-6">
        <h4 className="!font-semibold !text-sm !text-gray-800 !mb-3">
          {t("major") || "Major"}
        </h4>
        <div className="!space-y-2">
          <label className="!flex !items-center !space-x-2 !text-gray-700 !text-sm">
            <input
              type="radio"
              name="major"
              value="all"
              checked={selectedMajor === "all"}
              onChange={(e) => setSelectedMajor(e.target.value)}
              className="!text-blue-600 focus:!ring-blue-500"
            />
            <span>{t("allMajors") || "All Majors"}</span>
          </label>
          {majors.map((major) => (
            <label
              key={major.id || major.majorId}
              className="!flex !items-center !space-x-2 !text-gray-700 !text-sm"
            >
              <input
                type="radio"
                name="major"
                value={major.id || major.majorId}
                checked={selectedMajor === (major.id || major.majorId)}
                onChange={(e) => setSelectedMajor(e.target.value)}
                className="!text-blue-600 focus:!ring-blue-500"
              />
              <span>{major.name || major.majorName}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TopicFilterSidebar;
