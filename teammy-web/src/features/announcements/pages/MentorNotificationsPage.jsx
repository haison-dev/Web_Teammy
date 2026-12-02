import { useState } from "react";
import PagePlaceholder from "@/shared/components/PagePlaceholder";

// Cài đặt thông báo của mentor: chưa nối API (route đang ẩn khỏi menu). Giao diện tạm.
export default function MentorNotificationsPage() {
  const [settings, setSettings] = useState({
    application: { inApp: true, email: true },
    tasks: { inApp: true, email: false },
    deadlines: { inApp: true, email: false },
    digest: { inApp: true, email: false },
  });
  const toggle = (section, key) =>
    setSettings((prev) => ({ ...prev, [section]: { ...prev[section], [key]: !prev[section][key] } }));

  return <PagePlaceholder title="Notification Settings" data={{ settings, toggle }} />;
}
