import { ScrollText } from "lucide-react";
import { ALL_ACTION, LOG_ACTIONS, formatLogTime, useAuditLogs } from "@/features/reports/hooks/useAuditLogs";
import { AdminPage, Badge, DataTable, EmptyBlock, Panel, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Nhật ký hoạt động (admin): 200 bản ghi gần nhất, lọc theo hành động, ngày và từ khóa. Logic: useAuditLogs.

const LEVEL_TONE = { error: "rose", critical: "rose", warning: "amber", warn: "amber", info: "blue" };
const STATUS_TONE = { success: "emerald", succeeded: "emerald", failed: "rose", failure: "rose", error: "rose" };

const tone = (map, value) => map[String(value || "").toLowerCase()] || "slate";

export default function AuditLogsPage() {
  const p = useAuditLogs();
  const [from, to] = p.filters.dateRange ?? ["", ""];
  const setRange = (start, end) => p.setFilter("dateRange", start || end ? [start || end, end || start] : null);

  const columns = [
    { key: "timestamp", header: "Thời gian", className: "whitespace-nowrap text-xs text-ink-faint", render: (l) => formatLogTime(l.timestamp) },
    { key: "actor", header: "Người thực hiện", className: "font-semibold text-ink" },
    { key: "action", header: "Hành động", render: (l) => <Badge tone="violet">{l.action}</Badge> },
    {
      key: "entity",
      header: "Đối tượng",
      render: (l) => (
        <span>
          {l.entity}
          {l.entityId !== "-" && <span className="ml-1 text-xs text-ink-faint">#{String(l.entityId).slice(0, 8)}</span>}
        </span>
      ),
    },
    { key: "status", header: "Kết quả", render: (l) => (l.status ? <Badge tone={tone(STATUS_TONE, l.status)}>{l.status}</Badge> : "—") },
    { key: "level", header: "Mức", render: (l) => (l.level ? <Badge tone={tone(LEVEL_TONE, l.level)}>{l.level}</Badge> : "—") },
    { key: "platform", header: "Nền tảng", className: "text-xs" },
    { key: "description", header: "Nội dung", className: "max-w-xs truncate text-xs text-ink-faint", render: (l) => <span title={l.description}>{l.description || "—"}</span> },
  ];

  return (
    <AdminPage guide={GUIDES.auditLogs} tone="violet" icon={<ScrollText size={22} />} title="Nhật ký hệ thống" description="Hoạt động gần đây của người dùng trên hệ thống.">
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={(v) => p.setFilter("search", v)} placeholder="Tìm người thực hiện, hành động, đối tượng..." />
        <SelectFilter
          value={p.filters.action === ALL_ACTION ? "" : p.filters.action}
          onChange={(v) => p.setFilter("action", v || ALL_ACTION)}
          options={LOG_ACTIONS.map((a) => ({ value: a, label: a }))}
          placeholder="Mọi hành động"
        />
        <input type="date" aria-label="Từ ngày" className={FIELD_CLASS} value={from} onChange={(e) => setRange(e.target.value, to)} />
        <input type="date" aria-label="Đến ngày" className={FIELD_CLASS} value={to} onChange={(e) => setRange(from, e.target.value)} />
      </Toolbar>

      <Panel tone="violet" padded={false}>
        <DataTable columns={columns} rows={p.logs} loading={p.loading} pageSize={15} empty={<EmptyBlock icon={<ScrollText size={22} />} title="Không có bản ghi phù hợp" />} />
      </Panel>
    </AdminPage>
  );
}
