import React, { useCallback, useMemo, useState } from "react";
import { Steps, Button } from "antd";

import TopicImportUploadStep from "@/features/topics/components/import/TopicImportUploadStep";
import TopicImportPreviewStep from "@/features/topics/components/import/TopicImportPreviewStep";
import TopicImportResultStep from "@/features/topics/components/import/TopicImportResultStep";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useNavigate } from "react-router-dom";
import { UploadIcon, EyeIcon, CircleCheckIcon, ArrowLeftIcon } from "lucide-react";

const ImportTopicsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [rawData, setRawData] = useState([]);
  const [uploadedTopics, setUploadedTopics] = useState([]);
  const [mappedTopics, setMappedTopics] = useState([]);
  const [validationResult, setValidationResult] = useState(null);
  const [originalFile, setOriginalFile] = useState(null);

  const handleSetMappedTopics = useCallback(
    (list) => setMappedTopics(list),
    []
  );

  const steps = useMemo(
    () => [
      {
        title: t("uploadFile") || "Upload File",
        icon: <UploadIcon size="1em" />,
        content: (
          <TopicImportUploadStep
            setRawData={setRawData}
            setUploadedTopics={setUploadedTopics}
            setValidationResult={setValidationResult}
            setCurrentStep={setCurrentStep}
            setOriginalFile={setOriginalFile}
          />
        ),
      },
      {
        title: t("review") || "Review",
        icon: <EyeIcon size="1em" />,
        content: (
          <TopicImportPreviewStep
            uploadedTopics={uploadedTopics}
            setMappedTopics={handleSetMappedTopics}
            setCurrentStep={setCurrentStep}
            validationResult={validationResult}
            originalFile={originalFile}
          />
        ),
      },
      {
        title: t("import") || "Import",
        icon: <CircleCheckIcon size="1em" />,
        content: (
          <TopicImportResultStep
            mappedTopics={mappedTopics}
            setCurrentStep={setCurrentStep}
          />
        ),
      },
    ],
    [
      t,
      rawData,
      uploadedTopics,
      validationResult,
      originalFile,
      mappedTopics,
      handleSetMappedTopics,
    ]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold">
          {t("importTopics") || "Import Topics"}
        </h1>

        <Button
          type="default"
          icon={<ArrowLeftIcon size="1em" />}
          onClick={() => navigate("/moderator/topic")}
          className="mt-2 sm:mt-0 !border-gray-300 hover:!border-orange-400 hover:!text-orange-500"
        >
          {t("backToTopics") || "Back to Topics"}
        </Button>
      </div>

      <Steps
        current={currentStep}
        items={steps.map((s, i) => ({
          title: s.title,
          icon: s.icon,
          status:
            i < currentStep ? "finish" : i === currentStep ? "process" : "wait",
        }))}
      />

      <div className="bg-white border border-gray-100 rounded-xl shadow-sm p-8 mt-6">
        {steps[currentStep].content}
      </div>
    </div>
  );
};

export default ImportTopicsPage;
