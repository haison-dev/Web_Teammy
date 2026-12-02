import { Link } from "react-router-dom";
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  KanbanSquare,
  MessageSquare,
  MessagesSquare,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { useHomePage } from "@/features/home/hooks/useHomePage";
import Logo from "@/shared/components/Logo";
import Marquee from "@/shared/components/Marquee";
import { BoardIllustration, ChatIllustration, HeroIllustration } from "@/features/home/components/HomeIllustrations";

// Trang giới thiệu, phong cách học thuật: chữ grotesk đậm (font-display) cho tiêu đề, nền trắng/stone, viền mảnh, không đổ bóng.
// Logic: useHomePage.

const STEPS = [
  { title: "Hoàn thiện hồ sơ", text: "Khai báo chuyên ngành, vị trí mong muốn và các kỹ năng chính để hệ thống gợi ý nhóm phù hợp." },
  { title: "Lập nhóm", text: "Đăng bài tuyển thành viên hoặc ứng tuyển vào nhóm trên diễn đàn; trưởng nhóm duyệt đơn và gửi lời mời." },
  { title: "Chọn đề tài và mentor", text: "Duyệt kho đề tài của học kỳ, gửi yêu cầu tới mentor phụ trách và chờ xác nhận." },
  { title: "Thực hiện đồ án", text: "Quản lý backlog, bảng công việc và các cột mốc; mentor theo dõi tiến độ và gửi phản hồi." },
];

const FEATURES = [
  { icon: <MessagesSquare size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Diễn đàn tuyển thành viên", text: "Bài tuyển của nhóm và hồ sơ cá nhân của sinh viên, lọc theo vị trí và kỹ năng." },
  { icon: <BookOpen size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Kho đề tài", text: "Đề tài theo học kỳ và chuyên ngành, kèm mentor phụ trách và trạng thái đăng ký." },
  { icon: <KanbanSquare size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Không gian làm việc", text: "Backlog, bảng Kanban, cột mốc và báo cáo tiến độ cho từng nhóm." },
  { icon: <ClipboardList size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Phản hồi của mentor", text: "Mentor ghi nhận xét theo từng giai đoạn; nhóm theo dõi và xử lý các điểm cần cải thiện." },
  { icon: <MessageSquare size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Nhắn tin", text: "Trò chuyện trong nhóm và nhắn tin trực tiếp, cập nhật theo thời gian thực." },
  { icon: <ShieldCheck size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Quy định học kỳ", text: "Mốc thời gian lập nhóm, chọn đề tài và quy mô nhóm do nhà trường thiết lập." },
];

const ROLES = [
  { icon: <GraduationCap size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Sinh viên", text: "Lập nhóm, chọn đề tài, thực hiện và báo cáo đồ án." },
  { icon: <BookOpen size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Mentor", text: "Đề xuất đề tài, nhận hướng dẫn nhóm và đánh giá tiến độ." },
  { icon: <Users size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Điều phối viên", text: "Quản lý đề tài, nhóm và gửi thông báo trong học kỳ." },
  { icon: <UserCog size={20} strokeWidth={1.5} className="text-blue-900 dark:text-blue-300" />, title: "Quản trị viên", text: "Quản lý người dùng, danh mục, học kỳ và nhật ký hệ thống." },
];

const HIGHLIGHTS = ["Lập nhóm", "Chọn đề tài", "Kết nối mentor", "Quản lý công việc", "Theo dõi cột mốc", "Phản hồi định kỳ"];

const DISCIPLINES = [
  "Software Engineering",
  "Information Systems",
  "Digital Product Design",
  "Frontend",
  "Backend",
  "Mobile",
  "DevOps",
  "QA / Tester",
  "UI/UX Designer",
  "Business Analyst",
];

function SectionHeading({ index, eyebrow, title, children }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-900 dark:text-blue-300">
        {index} · {eyebrow}
      </p>
      <h2 className="mt-4 font-display text-3xl font-bold leading-snug text-slate-900 dark:text-slate-100 md:text-4xl">{title}</h2>
      {children && <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-400">{children}</p>}
    </div>
  );
}

function FeatureList({ items }) {
  return (
    <ul className="space-y-10">
      {items.map(({ icon, title, text }) => (
        <li key={title} className="flex gap-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">{icon}</span>
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
            <p className="mt-2 leading-7 text-slate-600 dark:text-slate-400">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Nút chính: đã đăng nhập thì vào ứng dụng, chưa thì mở modal đăng nhập. */
function CtaButton({ page, className }) {
  if (page.isAuthenticated) {
    return (
      <Link to={page.ctaPath} className={className}>
        Vào ứng dụng
      </Link>
    );
  }
  return (
    <button type="button" onClick={page.openLogin} className={className}>
      Đăng nhập để bắt đầu
    </button>
  );
}

export default function HomePage() {
  const page = useHomePage();

  return (
    <>
      {/* Mở đầu */}
      <section id="gioi-thieu" className="overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950">
        <div className="mx-auto grid max-w-6xl items-center gap-16 px-4 py-24 md:grid-cols-2 md:py-32">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-900 dark:text-blue-300">Nền tảng hỗ trợ đồ án Capstone</p>
            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.25] text-slate-900 dark:text-slate-100 md:text-5xl">
              Lập nhóm, chọn đề tài và thực hiện đồ án trên một nền tảng.
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-400">
              Teammy kết nối sinh viên, mentor và nhà trường trong suốt học kỳ: từ khi tìm thành viên đến khi hoàn
              thành sản phẩm cuối cùng.
            </p>
            <div className="mt-12 flex flex-wrap items-center gap-6">
              <CtaButton page={page} className="btn-primary px-6 py-3 text-sm" />
              <a href="#quy-trinh" className="text-sm font-medium text-slate-700 dark:text-slate-300 underline underline-offset-4 hover:text-slate-900 dark:hover:text-white">
                Xem quy trình
              </a>
            </div>
          </div>

          <div className="py-10 sm:px-10">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Dải chữ chạy: hoạt động chính (nền đậm) và chuyên ngành, vị trí (nền sáng, chạy ngược) */}
      <section aria-label="Điểm nổi bật" className="border-b border-slate-200 dark:border-slate-800">
        <Marquee
          items={HIGHLIGHTS}
          className="bg-blue-950 dark:bg-blue-900 py-6 text-white"
          itemClassName="font-display text-2xl font-bold md:text-4xl"
        />
        <Marquee
          items={DISCIPLINES}
          reverse
          separator="/"
          className="bg-white dark:bg-slate-900 py-4 text-slate-500 dark:text-slate-400"
          itemClassName="text-sm font-medium uppercase tracking-[0.2em]"
        />
      </section>

      {/* Quy trình */}
      <section id="quy-trinh" className="scroll-mt-16 border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-24">
          <SectionHeading index="I" eyebrow="Quy trình" title="Bốn bước của một đồ án">
            Mỗi học kỳ có các mốc thời gian riêng do nhà trường quy định. Teammy hướng dẫn sinh viên đi qua từng bước
            theo đúng mốc đó.
          </SectionHeading>
          <ol className="mt-14 grid gap-px border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="bg-white dark:bg-slate-900 p-8">
                <span className="font-display text-4xl font-bold text-slate-300 dark:text-slate-700">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-6 text-lg font-semibold text-slate-900 dark:text-slate-100">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Tính năng */}
      <section id="tinh-nang" className="scroll-mt-16 border-b border-slate-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-24">
          <SectionHeading index="II" eyebrow="Tính năng" title="Công cụ cho từng giai đoạn" />
          <div className="mt-16 grid items-center gap-14 lg:grid-cols-[1fr_1.3fr]">
            <FeatureList items={FEATURES.slice(0, 3)} />
            <BoardIllustration />
          </div>

          <div className="mt-24 grid items-center gap-14 lg:grid-cols-[1.3fr_1fr]">
            <div className="order-2 lg:order-1">
              <ChatIllustration />
            </div>
            <div className="order-1 lg:order-2">
              <FeatureList items={FEATURES.slice(3)} />
            </div>
          </div>
        </div>
      </section>

      {/* Vai trò */}
      <section id="vai-tro" className="scroll-mt-16 border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-24">
          <SectionHeading index="III" eyebrow="Vai trò" title="Mỗi người một phần việc">
            Quyền và giao diện được thiết kế riêng cho từng vai trò tham gia học kỳ.
          </SectionHeading>
          <dl className="mt-14 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {ROLES.map(({ icon, title, text }) => (
              <div key={title} className="grid gap-3 py-8 md:grid-cols-[18rem_1fr] md:items-center">
                <dt className="flex items-center gap-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  {icon}
                  {title}
                </dt>
                <dd className="leading-7 text-slate-600 dark:text-slate-400">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Kêu gọi */}
      <section className="bg-blue-950 dark:bg-blue-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-20 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold md:text-4xl">Sẵn sàng cho học kỳ mới?</h2>
            <p className="mt-3 text-lg text-blue-100">Đăng nhập bằng tài khoản do nhà trường cấp để bắt đầu.</p>
          </div>
          <CtaButton page={page} className="rounded-md bg-white px-6 py-3 text-sm font-medium text-blue-950 hover:bg-blue-50" />
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-slate-500 dark:text-slate-400 md:flex-row md:items-center">
          <Logo className="h-6 w-24" />
          <p>© {new Date().getFullYear()} Teammy · Nền tảng hỗ trợ đồ án Capstone</p>
        </div>
      </footer>
    </>
  );
}
