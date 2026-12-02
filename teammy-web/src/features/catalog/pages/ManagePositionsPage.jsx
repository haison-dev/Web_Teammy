import React, { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  notification,
  Select,
  Space,
  Table,
  Tooltip,
  Upload,
} from "antd";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { majorApi } from "@/features/catalog/api/majorApi";
import { positionApi } from "@/features/catalog/api/positionApi";
import { moveNewItemsFirst, toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { Trash2Icon, DownloadIcon, SquarePenIcon, PlusIcon, SearchIcon, UploadIcon } from "lucide-react";
import { useExcelImport } from "@/shared/hooks/useExcelImport";
import { useFileDownload } from "@/shared/hooks/useFileDownload";
import { findDefaultMajor, putDefaultMajorFirst } from "@/features/catalog/utils/majorUtils";

const { Option } = Select;

const getPositionId = (position) => String(position?.positionId ?? position?.id);

const ManagePositionsPage = () => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [positionList, setPositionList] = useState([]);
  const [majorList, setMajorList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ search: "", majorId: "" });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState(null);

  const fetchMajors = async () => {
    try {
      const res = await majorApi.list();
      const payload = res.data;
      const list = toList(payload);
      setMajorList(putDefaultMajorFirst(list));
      return list;
    } catch {
      notification.error({
        message: t("failedLoadMajors") || "Failed to load majors",
      });
    }
    return [];
  };

  const fetchPositions = async (majorId) => {
    setLoading(true);
    try {
      const params = majorId ? { majorId } : undefined;
      const res = await positionApi.list(params);
      const payload = res.data;
      setPositionList(toList(payload));
    } catch {
      notification.error({
        message: t("failedLoadPositions") || "Failed to load positions",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      const majors = await fetchMajors();
      const defaultMajor = findDefaultMajor(majors);
      const defaultMajorId = defaultMajor?.majorId ?? defaultMajor?.id ?? "";
      setFilters((prev) => ({ ...prev, majorId: defaultMajorId }));
      await fetchPositions(defaultMajorId);
    };
    init();
  }, []);

  const majorNameById = useMemo(() => {
    const map = new Map();
    (majorList || []).forEach((m) => {
      const id = m.majorId ?? m.id;
      if (id != null) {
        map.set(String(id), m.majorName ?? m.name ?? "");
      }
    });
    return map;
  }, [majorList]);

  const dataSource = useMemo(
    () =>
      (positionList || []).map((p, idx) => {
        const majorId = p.majorId ?? p.major?.majorId ?? null;
        const majorName =
          p.majorName ??
          p.major?.majorName ??
          (majorId != null ? majorNameById.get(String(majorId)) : "") ??
          "";
        return {
          key: p.positionId ?? p.id ?? idx,
          positionId: p.positionId ?? p.id,
          positionName: p.positionName ?? p.name ?? "",
          majorId,
          majorName,
          raw: p,
        };
      }),
    [positionList, majorNameById]
  );

  const filteredPositions = useMemo(() => {
    const searchText = filters.search.trim().toLowerCase();
    return dataSource.filter((p) => {
      const matchesMajor =
        !filters.majorId ||
        String(p.majorId) === String(filters.majorId);
      const matchesSearch = !searchText
        ? true
        : String(p.positionName).toLowerCase().includes(searchText);
      return matchesMajor && matchesSearch;
    });
  }, [dataSource, filters.majorId, filters.search]);

  const openAddModal = () => {
    setEditingPosition(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEditModal = (position) => {
    setEditingPosition(position);
    form.setFieldsValue({
      name: position.positionName || "",
      majorId: position.majorId ?? undefined,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editingPosition) {
        const res = await positionApi.update(
          editingPosition.positionId,
          {
            positionName: values.name,
            majorId: values.majorId,
          }
        );
        const payload = res.data;
        const updated = (Array.isArray(payload) ? payload[0] : payload) || {
          ...editingPosition,
          positionName: values.name,
          majorId: values.majorId,
        };
        notification.success({
          message: t("updated") || "Updated successfully",
        });
        setPositionList((prev) =>
          prev.map((p) =>
            (p.positionId ?? p.id) ===
            (editingPosition.positionId ?? editingPosition.id)
              ? {
                  ...p,
                  ...updated,
                  positionName: updated.positionName ?? updated.name,
                  majorId: updated.majorId ?? p.majorId,
                }
              : p
          )
        );
      } else {
        const res = await positionApi.create({
          positionName: values.name,
          majorId: values.majorId,
        });
        const payload = res.data;
        const createdRaw = Array.isArray(payload) ? payload[0] : payload;
        const created = createdRaw || {
          positionId: Date.now(),
          positionName: values.name,
          majorId: values.majorId,
        };
        const normalizedCreated = {
          ...created,
          positionName: created.positionName ?? created.name ?? values.name,
          majorId: created.majorId ?? values.majorId,
        };
        notification.success({
          message: t("created") || "Created successfully",
        });
        setPositionList((prev) => [normalizedCreated, ...prev]);
      }
      setIsModalOpen(false);
    } catch (error) {
      if (!error?.errorFields) {
        const apiMessage = getErrorMessage(error);
        if (apiMessage) {
          form.setFields([
            {
              name: "name",
              errors: [apiMessage],
            },
          ]);
        } else {
          notification.error({
            message: t("saveFailed") || "Failed to save position",
          });
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (position) => {
    Modal.confirm({
      title:
        t("confirmDelete")?.replace("{name}", position.positionName) ||
        `Delete ${position.positionName}?`,
      content:
        t("confirmDeleteContent") ||
        "This action cannot be undone. Do you want to continue?",
      centered: true,
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await positionApi.remove(position.positionId);
          notification.success({
            message: t("deleted") || "Deleted successfully",
          });
          await fetchPositions(filters.majorId);
        } catch {
          notification.error({
            message: t("deleteFailed") || "Failed to delete position",
          });
        }
      },
    });
  };

  const { isDownloading: templateLoading, download: handleDownloadTemplate } = useFileDownload(
    positionApi.downloadTemplate,
    "TeammyPositionsTemplate.xlsx",
  );

  const { isImporting: importing, uploadProps } = useExcelImport({
    importFile: positionApi.importFile,
    failedMessage: t("importFailed") || "Failed to import positions",
    onImported: async () => {
      const knownIds = new Set(positionList.map(getPositionId));
      await fetchPositions(filters.majorId);
      // Đưa các dòng mới import lên đầu để dễ kiểm tra.
      setPositionList((current) => moveNewItemsFirst(current, knownIds, getPositionId));
    },
  });

  const columns = [
    {
      title: t("positionName") || "Position",
      dataIndex: "positionName",
      key: "positionName",
      render: (text) => (
        <span className="font-medium text-gray-800">{text}</span>
      ),
    },
    {
      title: t("major") || "Major",
      dataIndex: "majorName",
      key: "majorName",
      render: (text) => <span className="text-gray-500">{text}</span>,
    },
    {
      title: t("actions") || "Actions",
      key: "actions",
      render: (_, record) => (
        <Space>
          <Tooltip title={t("edit") || "Edit"}>
            <Button
              icon={<SquarePenIcon size="1em" />}
              shape="circle"
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Tooltip title={t("delete") || "Delete"}>
            <Button
              icon={<Trash2Icon size="1em" />}
              shape="circle"
              danger
              onClick={() => handleDelete(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="inline-block text-2xl sm:text-3xl lg:text-4xl font-extrabold">
            {t("managementPositions") || "Manage Positions"}
          </h1>
        </div>
        <Space className="flex-wrap">
          <Button
            icon={<DownloadIcon size="1em" />}
            onClick={handleDownloadTemplate}
            loading={templateLoading}
            className="!border-gray-300 hover:!border-orange-400 hover:!text-orange-400 transition-all !py-5"
          >
            <span className="hidden sm:inline">
              {t("downloadTemplate") || "Download Template"}
            </span>
          </Button>
          <Upload {...uploadProps}>
            <Button
              icon={<UploadIcon size="1em" />}
              loading={importing}
              className="!border-gray-300 hover:!border-orange-400 hover:!text-orange-400 transition-all !py-5"
            >
              <span className="hidden sm:inline">
                {t("importPositions") || "Import Positions"}
              </span>
            </Button>
          </Upload>
          <Button
            icon={<PlusIcon size="1em" />}
            onClick={openAddModal}
            className="!bg-[#FF7A00] !text-white !border-none !rounded-md !px-6 !py-5 hover:!opacity-90"
          >
            <span className="hidden sm:inline">
              {t("addPosition") || "Add Position"}
            </span>
          </Button>
        </Space>
      </div>

      <div className="flex flex-col gap-6">
        <Card
          className="shadow-sm border-gray-100"
          styles={{ body: { padding: "20px 24px" } }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Input
              prefix={<SearchIcon size="1em" className="text-gray-400" />}
              placeholder={t("searchPositions") || "Search positions..."}
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
            />
            <Select
              value={filters.majorId}
              onChange={(v) => {
                setFilters((prev) => ({ ...prev, majorId: v }));
                fetchPositions(v);
              }}
              className="w-full"
            >
              {majorList.map((m) => (
                <Option key={m.majorId ?? m.id} value={m.majorId ?? m.id}>
                  {m.majorName ?? m.name}
                </Option>
              ))}
            </Select>
          </div>

          <Table
            columns={columns}
            dataSource={filteredPositions}
            loading={loading}
            pagination={{ pageSize: 8 }}
            bordered
            scroll={{ x: "max-content" }}
            className="rounded-lg mt-5"
          />
        </Card>
      </div>

      <Modal
        title={
          editingPosition
            ? t("editPosition") || "Edit Position"
            : t("addPosition") || "Add Position"
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        okText={t("save") || "Save"}
        cancelText={t("cancel") || "Cancel"}
        okButtonProps={{
          className: "!bg-[#FF7A00] hover:!opacity-90 !text-white !border-none",
        }}
        cancelButtonProps={{
          className:
            "!border-gray-300 hover:!border-orange-400 hover:!text-orange-400 transition-all",
        }}
        centered
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label={t("major") || "Major"}
            name="majorId"
            rules={[{ required: true, message: t("required") || "Required" }]}
          >
            <Select placeholder={t("selectMajor") || "Select major"}>
              {majorList.map((m) => (
                <Option key={m.majorId ?? m.id} value={m.majorId ?? m.id}>
                  {m.majorName ?? m.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            label={t("positionName") || "Position Name"}
            name="name"
            rules={[
              {
                required: true,
                message: t("required") || "Required",
              },
            ]}
          >
            <Input placeholder={t("enterPosition") || "Enter position name"} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ManagePositionsPage;
