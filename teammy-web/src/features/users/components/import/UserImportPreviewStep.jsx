import React, { useEffect, useState, useMemo } from "react";
import { Table, Button, Tag, notification } from "antd";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { userApi } from "@/features/users/api/userApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { CircleCheckIcon, CircleAlertIcon, CircleXIcon } from "lucide-react";

export default function UserImportPreviewStep({
  uploadedUsers,
  setMappedUsers,
  setCurrentStep,
  validationResult,
  originalFile,
}) {
  const { t } = useTranslation();
  const [previewData, setPreviewData] = useState([]);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!validationResult?.rows) return;

    const mapped = validationResult.rows.map((row, i) => {
      const idx = row.rowNumber ? row.rowNumber - 1 : i;
      const u = uploadedUsers?.[idx] || {};

      const roleRaw = u.role || "student";
      const role =
        String(roleRaw).charAt(0).toUpperCase() + String(roleRaw).slice(1);

      let status = row.isValid ? "Valid" : "Error";
      const issues = [];

      row.columns?.forEach((col) => {
        if (!col.isValid && col.errorMessage) {
          issues.push(`${col.column}: ${col.errorMessage}`);
        }
      });

      const hasMessages = Array.isArray(row.messages) && row.messages.length;
      if (hasMessages) {
        issues.push(...row.messages);
      }

      if (hasMessages) {
        status = "Error";
      } else if (issues.length > 0 && row.isValid) {
        status = "Warning";
      }

      return {
        key: i,
        row: row.rowNumber ?? i + 1,
        email: u.email || "",
        displayName: u.displayName || "",
        role,
        majorName: u.majorName || "-",
        gender: u.gender || "-",
        studentCode: u.studentCode || "-",
        gpa: u.gpa || "-",
        semesterCode: u.semesterCode || "-",
        status,
        issues,
      };
    });

    setPreviewData(mapped);
    setMappedUsers(mapped);
  }, [validationResult, uploadedUsers, setMappedUsers]);

  const handleImport = async () => {
    if (!originalFile) {
      notification.error({
        message: t("error") || "Error",
        description: t("noFileFound") || "No file found. Please start over.",
      });
      return;
    }

    try {
      setImporting(true);
      const res = await userApi.importFile(originalFile);

      if (res?.data) {
        notification.success({
          message: t("importSuccess") || "Import Successful",
          description: `${
            res.data.createdCount || previewData.length
          } users imported successfully`,
        });

        setCurrentStep(2);
      }
    } catch (err) {
      notification.error({
        message: t("importFailed") || "Import Failed",
        description: getErrorMessage(err) || t("pleaseTryAgain"),
      });
    } finally {
      setImporting(false);
    }
  };

  const validCount = previewData.filter((u) => u.status === t("valid")).length;
  const warnCount = previewData.filter((u) => u.status === t("warning")).length;
  const errorCount = previewData.filter((u) => u.status === t("error")).length;
  const ROLE_TAG = {
    student: { color: "blue" },
    mentor: { color: "green" },
    admin: { color: "red" },
    moderator: { color: "purple" },
  };
  const columns = useMemo(
    () => [
      { title: t("row") || "Row", dataIndex: "row", width: 60 },
      { title: t("email") || "Email", dataIndex: "email" },
      { title: t("displayName") || "Display Name", dataIndex: "displayName" },
      {
        title: t("role") || "Role",
        dataIndex: "role",
        render: (role) => {
          const key = String(role || "").toLowerCase();
          const cfg = ROLE_TAG[key] || { color: "default" };
          return <Tag color={cfg.color}>{role}</Tag>;
        },
      },
      { title: t("major") || "Major", dataIndex: "majorName" },
      { title: t("gender") || "Gender", dataIndex: "gender" },
      { title: t("studentCode") || "Student Code", dataIndex: "studentCode" },
      { title: t("gpa") || "GPA", dataIndex: "gpa" },
      { title: t("semesterCode") || "Semester Code", dataIndex: "semesterCode" },
      {
        title: t("status") || "Status",
        dataIndex: "status",
        render: (status) => {
          if (status === t("valid"))
            return (
              <Tag icon={<CircleCheckIcon size="1em" />} color="success">
                {t("valid")}
              </Tag>
            );
          if (status === t("warning"))
            return (
              <Tag icon={<CircleAlertIcon size="1em" />} color="warning">
                {t("warning")}
              </Tag>
            );
          return (
            <Tag icon={<CircleXIcon size="1em" />} color="error">
              {t("error")}
            </Tag>
          );
        },
      },
      {
        title: t("issues") || "Issues",
        dataIndex: "issues",
        render: (issues) =>
          issues?.length ? (
            <ul className="text-sm text-red-500 list-disc ml-4">
              {issues.map((i, idx) => (
                <li key={idx}>{i}</li>
              ))}
            </ul>
          ) : (
            "-"
          ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-800 mb-1">
          {t("previewValidate") || "Preview & Validate"}
        </h2>
        <p className="text-gray-500">
          {t("reviewDataBeforeImporting") ||
            "Review the data before importing."}
        </p>
      </div>

      <div className="flex justify-end items-center gap-6 text-sm font-medium text-gray-600">
        <span className="flex items-center gap-1 text-green-600">
          <span className="w-2 h-2 rounded-full bg-green-500" /> {validCount}{" "}
          {t("valid") || "Valid"}
        </span>
        <span className="flex items-center gap-1 text-yellow-600">
          <span className="w-2 h-2 rounded-full bg-yellow-400" /> {warnCount}{" "}
          {t("warning") || "Warnings"}
        </span>
        <span className="flex items-center gap-1 text-red-600">
          <span className="w-2 h-2 rounded-full bg-red-500" /> {errorCount}{" "}
          {t("error") || "Errors"}
        </span>
      </div>

      <Table
        columns={columns}
        dataSource={previewData}
        pagination={false}
        bordered
        className="rounded-xl overflow-hidden"
      />

      <div className="flex justify-between mt-6">
        <Button
          onClick={() => setCurrentStep(0)}
          className="border-gray-300 hover:border-orange-400"
        >
          {t("Back") || "Back"}
        </Button>

        <Button
          type="default"
          size="large"
          loading={importing}
          className="!bg-[#FF7A00] !text-white !border-none !rounded-md !px-6 !py-2 hover:!opacity-90"
          onClick={handleImport}
          disabled={errorCount > 0 || importing}
        >
          {importing
            ? t("importing") || "Importing..."
            : `${t("import") || "Import"} ${previewData.length} ${
                t("users") || "Users"
              }`}
        </Button>
      </div>
    </div>
  );
}
