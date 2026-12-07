import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Check,
  ClipboardList,
  GraduationCap,
  KanbanSquare,
  ListTodo,
  MessagesSquare,
  Sparkles,
  UserCog,
  Users,
} from "lucide-react";
import { useHomePage } from "@/features/home/hooks/useHomePage";
import Reveal from "@/features/home/components/Reveal";
import {
  BoardIllustration,
  ChatIllustration,
  HeroIllustration,
  MatchIllustration,
  ScheduleIllustration,
  TodoIllustration,
} from "@/features/home/components/HomeIllustrations";
import Logo from "@/shared/components/Logo";

// Trang giới thiệu theo hệ màu ấm của ứng dụng: nền kem, thẻ bo lớn, nút viên thuốc. Logic: useHomePage.
// Chuyển động chỉ chạy khi cuộn: nội dung hiện dần (Reveal), hình hero trôi lệch nhau và đường quy trình tô dần
// (biến --progress). Tất cả tắt khi người dùng bật "giảm chuyển động".

const TILE = {
  brand: "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300",
  emerald: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  rose: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
};

const HERO_POINTS = ["Gợi ý theo kỹ năng", "Backlog, bảng và cột mốc", "Lịch review và bảo vệ"];

const STEPS = [
  {
    title: "Hoàn thiện hồ sơ",
    text: "Khai báo chuyên ngành, vị trí mong muốn và kỹ năng để hệ thống gợi ý bài tuyển, ứng viên và đề tài phù hợp.",
    tags: ["Hồ sơ", "Kỹ năng"],
  },
  {
    title: "Lập nhóm",
    text: "Tạo nhóm rồi mời bạn qua email, hoặc đăng bài tuyển trên diễn đàn và duyệt đơn ứng tuyển.",
    tags: ["Diễn đàn", "Lời mời"],
  },
  {
    title: "Chọn đề tài và mentor",
    text: "Lọc kho đề tài theo chuyên ngành, gửi lời mời tới mentor phụ trách và chờ mentor nhận nhóm.",
    tags: ["Đề tài", "Mentor"],
  },
  {
    title: "Thực hiện đồ án",
    text: "Chia backlog theo cột mốc, giao việc trên bảng, đặt lịch họp với mentor và nộp các yêu cầu mentor giao.",
    tags: ["Workspace", "Lịch hẹn"],
  },
  {
    title: "Review và bảo vệ",
    text: "Xem lịch các buổi review và bảo vệ của nhóm: thời gian, phòng, giảng viên; có thông báo khi lịch thay đổi.",
    tags: ["Lịch đồ án", "Thông báo"],
  },
];

const ROLES = [
  {
    icon: <GraduationCap size={22} />,
    tone: TILE.brand,
    title: "Sinh viên",
    text: "Lập nhóm, chọn đề tài và làm đồ án cùng nhóm.",
    tasks: ["Tìm nhóm hoặc thành viên phù hợp", "Giao việc và theo dõi cột mốc", "Xem lịch review và bảo vệ"],
  },
  {
    icon: <BookOpen size={22} />,
    tone: TILE.amber,
    title: "Mentor",
    text: "Đề xuất đề tài và hướng dẫn tối đa 3 nhóm mỗi kỳ.",
    tasks: ["Nhận hoặc từ chối lời mời của nhóm", "Mở giờ rảnh để nhóm đặt lịch họp", "Giao yêu cầu và duyệt bài nộp"],
  },
  {
    icon: <Users size={22} />,
    tone: TILE.emerald,
    title: "Điều phối viên",
    text: "Vận hành học kỳ: đề tài, nhóm và lịch đồ án.",
    tasks: ["Quản lý đề tài và giám sát nhóm", "Xếp lịch review và bảo vệ", "Gửi thông báo tới sinh viên"],
  },
  {
    icon: <UserCog size={22} />,
    tone: TILE.violet,
    title: "Quản trị viên",
    text: "Quản lý tài khoản, danh mục và phân quyền.",
    tasks: ["Người dùng, ngành và học kỳ", "Cấu hình quyền cho từng vai trò", "Xem nhật ký hệ thống"],
  },
];

function SectionHeading({ eyebrow, title, center = false, children }) {
  return (
    <Reveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
      <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-ink md:text-[2.75rem]">{title}</h2>
      {children && <p className="mt-5 text-lg leading-8 text-ink-soft">{children}</p>}
    </Reveal>
  );
}

/** Thẻ tính năng; children là hình minh họa nhỏ đặt dưới phần chữ. */
function FeatureCard({ icon, tone, title, text, children }) {
  return (
    <article className="card-raised flex h-full flex-col p-6 transition duration-300 hover:-translate-y-1 hover:shadow-pop motion-reduce:hover:translate-y-0 sm:p-7">
      <span className={`icon-tile h-11 w-11 ${tone}`}>{icon}</span>
      <h3 className="mt-5 text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-ink-soft">{text}</p>
      {children && <div className="mt-6 flex flex-1 flex-col">{children}</div>}
    </article>
  );
}

/** Nút chính: đã đăng nhập thì vào ứng dụng, chưa thì mở modal đăng nhập. */
function CtaButton({ page, className }) {
  const content = (
    <>
      {page.isAuthenticated ? "Vào ứng dụng" : "Đăng nhập để bắt đầu"}
      <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </>
  );
  if (page.isAuthenticated) {
    return (
      <Link to={page.ctaPath} className={`group ${className}`}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={page.openLogin} className={`group ${className}`}>
      {content}
    </button>
  );
}

export default function HomePage() {
  const page = useHomePage();

  return (
    <div data-home>
      {/* Mở đầu */}
      <section id="gioi-thieu" ref={page.heroRef} className="relative overflow-hidden border-b border-line bg-canvas">
        {/* Quầng sáng tĩnh phía sau, không chuyển động */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(45%_55%_at_85%_25%,var(--color-brand-100),transparent_70%),radial-gradient(35%_45%_at_5%_95%,var(--color-amber-100),transparent_70%)] dark:opacity-15"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 pt-16 md:pt-24 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pb-32">
          <div>
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-surface px-3.5 py-1.5 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:text-brand-300">
                <Sparkles size={14} /> Nền tảng hỗ trợ đồ án Capstone
              </span>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-7 font-display text-[2.1rem] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-5xl lg:text-[3.6rem]">
                Từ lập nhóm đến bảo vệ đồ án, trên{" "}
                <span className="relative whitespace-nowrap text-brand-600 dark:text-brand-400">
                  cùng một nền tảng
                  {/* Nét gạch chân vẽ dần một lần khi tải trang */}
                  <svg aria-hidden="true" viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full">
                    <path
                      d="M3 10C80 3 170 2 297 7"
                      pathLength="1"
                      strokeDasharray="1"
                      fill="none"
                      strokeWidth="5"
                      strokeLinecap="round"
                      className="animate-draw stroke-brand-300 motion-reduce:animate-none dark:stroke-brand-500/60"
                    />
                  </svg>
                </span>
                .
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-8 max-w-xl text-lg leading-8 text-ink-soft">
                Teammy đồng hành cùng sinh viên, mentor và nhà trường suốt học kỳ: tìm thành viên, chọn đề tài, giao việc,
                họp với mentor và theo dõi các mốc review cho tới buổi bảo vệ.
              </p>
            </Reveal>
            <Reveal delay={240} className="mt-10 flex flex-wrap items-center gap-3">
              <CtaButton page={page} className="btn-primary px-6 py-3" />
              <a href="#quy-trinh" className="btn-outline px-6 py-3">
                Xem quy trình
              </a>
            </Reveal>
            <Reveal delay={320}>
              <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink-soft">
                {HERO_POINTS.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <span className="icon-tile h-5 w-5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <Reveal from="zoom" delay={200}>
            <HeroIllustration />
          </Reveal>
        </div>
      </section>

      {/* Quy trình: tiêu đề đứng yên bên trái, đường nối các bước tô màu theo tiến độ cuộn.
          overflow-x-clip thay cho overflow-hidden để không làm hỏng sticky. */}
      <section id="quy-trinh" className="scroll-mt-16 overflow-x-clip border-b border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-14 px-4 py-24 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:py-32">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHeading eyebrow="Quy trình" title="Năm bước của một học kỳ đồ án">
              Mỗi học kỳ có các mốc thời gian riêng do nhà trường quy định. Teammy dẫn nhóm đi qua từng bước đúng hạn, không
              bỏ sót việc nào.
            </SectionHeading>
          </div>

          {/* Đường nối chạy từ tâm chấm đầu tới đáy danh sách; --progress tô màu tới ngang 60% màn hình. */}
          <ol ref={page.processRef} className="relative space-y-6">
            <span aria-hidden="true" className="absolute bottom-0 left-6 top-6 w-0.5 -translate-x-1/2 bg-line" />
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-6 top-6 w-0.5 origin-top -translate-x-1/2 scale-y-[var(--progress,1)] bg-brand-500"
            />
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative">
                {/* Che phần đường thừa dưới chấm cuối; nằm ngoài Reveal để không mờ theo hiệu ứng hiện. */}
                {i === STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-6 top-12 w-2 -translate-x-1/2 bg-surface" />}
                <Reveal from="right" className="relative flex gap-5 sm:gap-6">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-brand-500 bg-surface font-display text-sm font-bold text-brand-700 dark:text-brand-300">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="card-raised flex-1 p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-pop motion-reduce:hover:translate-y-0">
                    <h3 className="text-lg font-semibold text-ink">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">{step.text}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {step.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-ink-soft">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Tính năng: lưới bento */}
      <section id="tinh-nang" className="scroll-mt-16 border-b border-line bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-24 lg:py-32">
          <SectionHeading center eyebrow="Tính năng" title="Đủ công cụ cho từng giai đoạn">
            Từ lúc tìm người đến buổi bảo vệ, mọi việc của nhóm nằm ở một chỗ và cập nhật theo thời gian thực.
          </SectionHeading>

          {/* dense: ở 2 cột, thẻ lẻ được kéo lên lấp chỗ trống cạnh thẻ chiếm 2 cột */}
          <div className="mt-16 grid grid-flow-row-dense gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Reveal className="md:col-span-2 lg:row-span-2">
              <FeatureCard
                icon={<KanbanSquare size={22} />}
                tone={TILE.brand}
                title="Không gian làm việc của nhóm"
                text="Backlog, bảng Kanban và cột mốc có hạn chót; báo cáo đóng góp và điểm đánh giá của từng thành viên."
              >
                <BoardIllustration />
              </FeatureCard>
            </Reveal>
            <Reveal delay={100}>
              <FeatureCard
                icon={<Sparkles size={22} />}
                tone={TILE.emerald}
                title="Gợi ý phù hợp"
                text="Bài tuyển, ứng viên và đề tài được xếp theo mức khớp kỹ năng, kèm nhãn Phù hợp %."
              >
                <MatchIllustration />
              </FeatureCard>
            </Reveal>
            <Reveal delay={150}>
              <FeatureCard
                icon={<CalendarCheck size={22} />}
                tone={TILE.amber}
                title="Lịch đồ án"
                text="Mốc review và bảo vệ của học kỳ, buổi của từng nhóm cùng thời gian, phòng và giảng viên."
              >
                <ScheduleIllustration />
              </FeatureCard>
            </Reveal>

            <Reveal>
              <FeatureCard
                icon={<BookOpen size={22} />}
                tone={TILE.sky}
                title="Kho đề tài và mentor"
                text="Đề tài theo học kỳ và chuyên ngành; xem mentor còn nhận nhóm và nhắn tin trước khi gửi lời mời."
              />
            </Reveal>
            <Reveal delay={100}>
              <FeatureCard
                icon={<CalendarClock size={22} />}
                tone={TILE.violet}
                title="Lịch hẹn với mentor"
                text="Mentor mở giờ rảnh, trưởng nhóm chọn ô trống để đặt lịch; dời hay hủy lịch đều có thông báo."
              />
            </Reveal>
            <Reveal delay={200}>
              <FeatureCard
                icon={<ClipboardList size={22} />}
                tone={TILE.rose}
                title="Yêu cầu của mentor"
                text="Mentor giao yêu cầu như viết SRS; nhóm nộp tệp hoặc link, mentor duyệt hoặc yêu cầu sửa đến khi đạt."
              />
            </Reveal>

            <Reveal className="md:col-span-2">
              <article className="card-raised grid h-full items-center gap-8 p-6 transition duration-300 hover:-translate-y-1 hover:shadow-pop motion-reduce:hover:translate-y-0 sm:p-7 lg:grid-cols-[0.8fr_1fr]">
                <div>
                  <span className={`icon-tile h-11 w-11 ${TILE.brand}`}>
                    <MessagesSquare size={22} />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold text-ink">Nhắn tin theo thời gian thực</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-soft">
                    Trò chuyện trong nhóm, nhắn riêng với mentor và nhận phản hồi ngay trong luồng tin, không cần ứng dụng
                    khác.
                  </p>
                </div>
                <ChatIllustration />
              </article>
            </Reveal>
            <Reveal delay={100}>
              <FeatureCard
                icon={<ListTodo size={22} />}
                tone={TILE.amber}
                title="Việc cần làm và thông báo"
                text="Gom lời mời, đơn chờ duyệt, hạn sắp tới và thông báo của nhà trường vào một danh sách."
              >
                <TodoIllustration />
              </FeatureCard>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Vai trò */}
      <section id="vai-tro" className="scroll-mt-16 border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-24 lg:py-32">
          <SectionHeading eyebrow="Vai trò" title="Mỗi người một phần việc">
            Quyền và giao diện được thiết kế riêng cho từng vai trò tham gia học kỳ.
          </SectionHeading>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map((role, i) => (
              <Reveal key={role.title} delay={i * 100}>
                <article className="card-raised h-full p-6 transition duration-300 hover:-translate-y-1 hover:shadow-pop motion-reduce:hover:translate-y-0">
                  <span className={`icon-tile h-12 w-12 ${role.tone}`}>{role.icon}</span>
                  <h3 className="mt-5 font-display text-xl font-bold text-ink">{role.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-soft">{role.text}</p>
                  <ul className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm text-ink-soft">
                    {role.tasks.map((task) => (
                      <li key={task} className="flex gap-2">
                        <Check size={16} className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-400" />
                        {task}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Kêu gọi */}
      <section className="bg-canvas px-4 py-24">
        <Reveal from="zoom" className="mx-auto max-w-6xl">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand-500 to-brand-700 px-8 py-16 text-center text-white sm:px-16 md:py-20">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[40px] border-brand-50/10" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 -left-16 h-80 w-80 rounded-full bg-brand-50/10" />
            <h2 className="relative font-display text-3xl font-extrabold tracking-tight md:text-5xl">Sẵn sàng cho học kỳ mới?</h2>
            <p className="relative mx-auto mt-4 max-w-xl text-lg text-brand-50">Đăng nhập bằng tài khoản do nhà trường cấp để bắt đầu.</p>
            <CtaButton page={page} className="btn-ink relative mt-10 px-7 py-3.5" />
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-10 text-sm text-ink-faint md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <Logo className="h-8" />
            <span className="hidden h-5 w-px bg-line sm:block" />
            <span className="hidden sm:block">Nền tảng hỗ trợ đồ án Capstone</span>
          </div>
          <p>© {new Date().getFullYear()} Teammy</p>
        </div>
      </footer>
    </div>
  );
}
