import { useRef } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, FileSpreadsheet, RotateCcw, Upload, XCircle } from "lucide-react";
import { Badge, DataTable, Panel, StatCard } from "@/shared/components/admin/AdminUi";

// Trình hướng dẫn import 3 bước: Tải tệp → Xem lại kết quả kiểm tra → Hoàn tất. Dùng cho import người dùng và đề tài.
// Nhận dữ liệu và hành động từ hook (useUserImport / useTopicImport), không chứa logic nghiệp vụ.

const STEPS = ["Tải tệp lên", "Xem lại", "Hoàn tất"];

const STATUS_TONE = { Valid: "emerald", Warning: "amber", Error: "rose" };
const STATUS_LABEL = { Valid: "Hợp lệ", Warning: "Cảnh báo", Error: "Lỗi" };

function Stepper({ step }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Các bước">
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={label} className="flex-1 items-center gap-2">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                done ? "bg-emerald-600 text-white" : current ? "bg-brand-500 text-white dark:bg-brand-500" : "bg-sunken text-ink-faint dark:text-ink-faint"
              }`}
            >
              {done ? <CheckCircle2 size={16} /> : i + 1}
            </span>
            <span className={`text-sm font-semibold ${current ? "text-ink" : "text-ink-faint dark:text-ink-faint"}`}>{label}</span>
            {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded-full ${done ? "bg-emerald-500" : "bg-sunken"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * @param step 0 | 1 | 2
 * @param columns cột bảng xem trước (DataTable); cột trạng thái và lỗi được thêm tự động
 * @param preview các hàng: { key, row, status?|statusLabel, issues }
 * @param counts { valid, warning, error }
 */
export default function ImportWizard({
  step,
  title,
  accept = ".xlsx,.xls",
  hint,
  columns,
  preview,
  counts,
  validating,
  importing,
  onUpload,
  onTemplate,
  onConfirm,
  onRestart,
  onBack,
  backLabel,
  resultText,
}) {
  const inputRef = useRef(null);
  const hasError = counts.error > 0;

  const previewColumns = [
    { key: "row", header: "Dòng", className: "w-16 text-ink-faint" },
    ...columns,
    {
      key: "state",
      header: "Kết quả",
      render: (r) => {
        const s = r.status && STATUS_TONE[r.status] ? r.status : r.statusLabel;
        return <Badge tone={STATUS_TONE[s] || "slate"}>{STATUS_LABEL[s] || s}</Badge>;
      },
    },
    {
      key: "issues",
      header: "Chi tiết",
      render: (r) => (r.issues?.length ? <span className="text-xs text-rose-600 dark:text-rose-400">{r.issues.join("; ")}</span> : <span className="text-ink-faint">—</span>),
    },
  ];

  return (
    <div className="space-y-6">
      <Stepper step={step} />

      {step === 0 && (
        <Panel tone="blue" title="Tải tệp lên" icon={<Upload size={16} />}>
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) onUpload(file);
            }}
            className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-line-strong px-6 py-14 text-center transition-colors hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-600/20"
          >
            <span className="icon-tile h-14 w-14 bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              <FileSpreadsheet size={26} />
            </span>
            <p className="font-display text-lg font-bold text-ink">{validating ? "Đang kiểm tra tệp..." : "Kéo thả tệp vào đây hoặc bấm để chọn"}</p>
            <p className="text-sm text-ink-faint dark:text-ink-faint">{hint || `Định dạng hỗ trợ: ${accept}`}</p>
            <input
              ref={inputRef}
              hidden
              type="file"
              accept={accept}
              disabled={validating}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) onUpload(file);
              }}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={onTemplate} className="btn-outline px-4 py-2 text-sm">
              <Download size={15} /> Tải tệp mẫu
            </button>
            <button type="button" onClick={onBack} className="btn-outline px-4 py-2 text-sm">
              <ArrowLeft size={15} /> {backLabel}
            </button>
          </div>
        </Panel>
      )}

      {step === 1 && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard icon={<CheckCircle2 size={18} />} label="Hợp lệ" value={counts.valid} tone="emerald" />
            <StatCard icon={<AlertTriangle size={18} />} label="Cảnh báo" value={counts.warning} tone="amber" />
            <StatCard icon={<XCircle size={18} />} label="Lỗi" value={counts.error} tone="rose" />
          </div>
          <Panel tone="blue" title={`Xem lại ${title}`} icon={<FileSpreadsheet size={16} />} padded={false}>
            <DataTable columns={previewColumns} rows={preview} pageSize={10} />
          </Panel>
          {hasError && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">Có dòng bị lỗi. Hãy sửa tệp rồi tải lên lại, hoặc tiếp tục để chỉ nhập các dòng hợp lệ.</p>}
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={onRestart} className="btn-outline px-4 py-2 text-sm">
              <RotateCcw size={15} /> Chọn tệp khác
            </button>
            <button type="button" onClick={onConfirm} disabled={importing || counts.valid + counts.warning === 0} className="btn-primary px-5 py-2 text-sm">
              {importing ? "Đang nhập..." : `Nhập ${counts.valid + counts.warning} dòng`}
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <Panel tone="emerald">
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="icon-tile h-14 w-14 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 size={28} />
            </span>
            <p className="font-display text-xl font-bold text-ink">Nhập dữ liệu thành công</p>
            <p className="text-sm text-ink-faint dark:text-ink-faint">{resultText}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={onRestart} className="btn-outline px-4 py-2 text-sm">
                Nhập thêm
              </button>
              <button type="button" onClick={onBack} className="btn-primary px-4 py-2 text-sm">
                {backLabel}
              </button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
