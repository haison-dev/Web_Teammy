import { useState } from "react";
import { Bell, CalendarClock, ClipboardList, FileText, Mail, Smartphone } from "lucide-react";
import { AdminPage, Panel } from "@/shared/components/admin/AdminUi";
import { GUIDES } from "@/shared/constants/guides";

// Cài đặt thông báo của mentor: chưa nối API (route đang ẩn khỏi menu), thay đổi chỉ lưu trên trang này.
const SECTIONS = [
  { key: "application", icon: <ClipboardList size={18} />, tone: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300", title: "Yêu cầu hướng dẫn", text: "Khi nhóm gửi lời mời hoặc yêu cầu bạn làm mentor." },
  { key: "tasks", icon: <FileText size={18} />, tone: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300", title: "Công việc của nhóm", text: "Khi nhóm tạo hoặc hoàn thành công việc quan trọng." },
  { key: "deadlines", icon: <CalendarClock size={18} />, tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", title: "Hạn chót", text: "Nhắc khi cột mốc của nhóm sắp đến hạn hoặc quá hạn." },
  { key: "digest", icon: <Bell size={18} />, tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", title: "Tổng hợp hằng tuần", text: "Bản tóm tắt tiến độ các nhóm bạn hướng dẫn." },
];

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-brand-500" : "bg-line-strong"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
    </button>
  );
}

export default function MentorNotificationsPage() {
  const [settings, setSettings] = useState({
    application: { inApp: true, email: true },
    tasks: { inApp: true, email: false },
    deadlines: { inApp: true, email: false },
    digest: { inApp: true, email: false },
  });
  const toggle = (section, key) => setSettings((prev) => ({ ...prev, [section]: { ...prev[section], [key]: !prev[section][key] } }));

  return (
    <AdminPage guide={GUIDES.mentorNotifications} tone="amber" icon={<Bell size={22} />} title="Cài đặt thông báo" description="Chọn cách bạn muốn nhận thông báo.">
      <Panel tone="amber" padded={false}>
        <ul className="divide-y divide-line dark:divide-line">
          {SECTIONS.map((s) => (
            <li key={s.key} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <span className={`icon-tile h-10 w-10 ${s.tone}`}>{s.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{s.title}</p>
                <p className="text-sm text-ink-faint dark:text-ink-faint">{s.text}</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-ink-soft dark:text-ink-faint">
                <Smartphone size={15} /> Trong ứng dụng
                <Switch checked={settings[s.key].inApp} onChange={() => toggle(s.key, "inApp")} label={`${s.title}: trong ứng dụng`} />
              </label>
              <label className="flex items-center gap-2 text-sm text-ink-soft dark:text-ink-faint">
                <Mail size={15} /> Email
                <Switch checked={settings[s.key].email} onChange={() => toggle(s.key, "email")} label={`${s.title}: email`} />
              </label>
            </li>
          ))}
        </ul>
      </Panel>
    </AdminPage>
  );
}
