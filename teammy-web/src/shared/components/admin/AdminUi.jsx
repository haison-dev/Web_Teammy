import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search, Upload, X } from "lucide-react";
import { GuideButton, GuidePanel } from "@/shared/components/ui/Guide";
import { useGuide } from "@/shared/hooks/useGuide";
import { FIELD_CLASS, LABEL_CLASS, TONES } from "@/shared/components/admin/adminStyles";

// Bộ thành phần dùng chung cho các trang quản trị: khung trang, thẻ số liệu, bảng dữ liệu, thanh công cụ, ô nhập.

/** Khung trang: tiêu đề có icon màu, mô tả và nhóm nút hành động bên phải. */
export function AdminPage({ icon, title, description, actions, guide: content, tone = "blue", children }) {
  const guide = useGuide();
  const t = TONES[tone] || TONES.blue;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {icon && <span className={`icon-tile h-12 w-12 ${t.tile}`}>{icon}</span>}
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
            {description && <p className="mt-0.5 text-sm text-ink-faint dark:text-ink-faint">{description}</p>}
          </div>
        </div>
        {(actions || content) && <div className="flex flex-wrap items-center gap-2">{content && <GuideButton guide={guide} />}{actions}</div>}
      </header>
      {content && <GuidePanel guide={guide} content={content} />}
      {children}
    </div>
  );
}

/** Thẻ chứa nội dung, viền trên màu. */
export function Panel({ title, icon, tone = "blue", aside, children, className = "", padded = true }) {
  const t = TONES[tone] || TONES.blue;
  return (
    <section className={`card-raised overflow-hidden ${t.top} ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2.5 font-display text-[13px] font-extrabold uppercase tracking-wider text-ink-soft">
            {icon && <span className={`icon-tile h-8 w-8 ${t.tile}`}>{icon}</span>}
            {title}
          </h2>
          {aside}
        </div>
      )}
      <div className={padded ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export function StatCard({ icon, label, value, tone = "blue", hint }) {
  const t = TONES[tone] || TONES.blue;
  return (
    <div className={`card-raised p-5 ${t.top}`}>
      <span className={`icon-tile h-10 w-10 ${t.tile}`}>{icon}</span>
      <p className="mt-3 font-display text-3xl font-extrabold text-ink">{value}</p>
      <p className="text-sm font-medium text-ink-faint dark:text-ink-faint">{label}</p>
      {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
    </div>
  );
}

export function Badge({ tone = "slate", children }) {
  return <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold ${TONES[tone]?.chip || TONES.slate.chip}`}>{children}</span>;
}

export function EmptyBlock({ icon, title, children }) {
  return (
    <div className="px-6 py-14 text-center">
      {icon && <span className="icon-tile mx-auto mb-3 h-12 w-12 bg-sunken text-ink-faint dark:text-ink-faint">{icon}</span>}
      <p className="font-display text-lg font-bold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-faint dark:text-ink-faint">{children}</p>}
    </div>
  );
}

/**
 * Thanh lọc phía trên bảng: lưới cột đều nhau. Các ô nằm cùng một hàng, nhiều quá thì tự xuống hàng thứ hai;
 * mỗi ô rộng hết cột của nó nên các hàng luôn thẳng cột.
 */
export function Toolbar({ children }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] items-end gap-3">{children}</div>;
}

export function SearchInput({ value, onChange, placeholder = "Tìm kiếm...", className = "w-full" }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-700 dark:text-brand-300" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${FIELD_CLASS} pl-9`} />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Xóa tìm kiếm" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint hover:text-ink-soft">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/** Ô chọn có danh sách { value, label }. */
export function SelectFilter({ value, onChange, options, placeholder, className = "w-full", label }) {
  return (
    <select aria-label={label || placeholder} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={`${FIELD_CLASS.replace("w-full ", "")} ${className}`}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Nhãn + ô nhập + thông báo lỗi. children là control (input/select/textarea). */
export function Field({ label, error, hint, children }) {
  return (
    <div>
      {label && <label className={LABEL_CLASS}>{label}</label>}
      {children}
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-ink-faint dark:text-ink-faint">{hint}</p>}
    </div>
  );
}

/** Nút chọn tệp Excel để import: dùng inputProps từ useExcelImport. */
export function ImportButton({ inputProps, importing, label = "Nhập Excel" }) {
  return (
    <label className={`btn-outline cursor-pointer px-4 py-2 text-sm ${importing ? "pointer-events-none opacity-60" : ""}`}>
      <Upload size={15} /> {importing ? "Đang nhập..." : label}
      <input hidden {...inputProps} />
    </label>
  );
}

export function TemplateButton({ onClick, loading, label = "Tải tệp mẫu" }) {
  return (
    <button type="button" onClick={onClick} disabled={loading} className="btn-outline px-4 py-2 text-sm">
      <Download size={15} /> {loading ? "Đang tải..." : label}
    </button>
  );
}

/**
 * Bảng dữ liệu có phân trang phía client.
 * columns: [{ key, header, render?(row), className?, headerClassName? }]. Bấm hàng gọi onRowClick(row) nếu có.
 */
export function DataTable({ columns, rows, rowKey = "key", loading, empty, pageSize = 10, onRowClick, footerExtra }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));

  useEffect(() => {
    setPage((p) => Math.min(p, pages));
  }, [pages]);

  const visible = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page, pageSize]);

  if (loading) return <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải dữ liệu...</p>;
  if (rows.length === 0) return empty || <EmptyBlock title="Không có dữ liệu" />;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-sunken text-xs font-extrabold uppercase tracking-wider text-ink-faint dark:text-ink-faint">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`px-4 py-3 ${c.headerClassName || ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line dark:divide-line">
            {visible.map((row, i) => (
              <tr
                key={row[rowKey] ?? i}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`hover:bg-brand-50 ${onRowClick ? "cursor-pointer" : ""}`}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 align-middle text-ink-soft ${c.className || ""}`}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
        <span className="text-ink-faint dark:text-ink-faint">
          {rows.length} mục {footerExtra}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline px-2.5 py-1.5" aria-label="Trang trước">
            <ChevronLeft size={16} />
          </button>
          <span className="font-semibold text-ink-soft">
            {page} / {pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-outline px-2.5 py-1.5" aria-label="Trang sau">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </>
  );
}

/** Nút hành động nhỏ trong hàng bảng (icon). */
export function RowAction({ icon, label, onClick, tone = "slate", disabled }) {
  const color =
    tone === "rose"
      ? "text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950"
      : tone === "blue"
        ? "text-brand-700 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-600"
        : "text-ink-faint hover:bg-sunken";
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`rounded-lg p-1.5 disabled:opacity-40 ${color}`}
    >
      {icon}
    </button>
  );
}

/** Thanh tiến độ ngang. */
export function ProgressBar({ value, tone = "blue", className = "h-2.5" }) {
  return (
    <div className={`overflow-hidden rounded-full bg-sunken ${className}`}>
      <div className={`h-full rounded-full bg-gradient-to-r ${TONES[tone]?.bar || TONES.blue.bar}`} style={{ width: `${Math.min(100, Math.max(0, value || 0))}%` }} />
    </div>
  );
}
