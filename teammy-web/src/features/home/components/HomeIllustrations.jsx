import { BadgeCheck, CalendarCheck, CalendarDays, ChartColumn, Check, Flag } from "lucide-react";

// Hình minh họa giao diện Teammy cho trang chủ, dựng bằng Tailwind + SVG (không dùng ảnh). Dữ liệu chỉ để minh họa.
// Chuyển động khi cuộn:
// - Hero đọc biến --progress của section (useScrollProgress) để các lớp trôi lệch tốc độ nhau (thị sai).
// - Các hình còn lại chạy khi Reveal bao ngoài báo đã thấy (group-data-[visible=true]/reveal).
// Bật "giảm chuyển động" thì không có --progress và Reveal hiện ngay, nên chỉ thấy trạng thái cuối.

const TONES = {
  brand: "bg-brand-100 text-brand-700 dark:bg-brand-500/25 dark:text-brand-200",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  emerald: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  rose: "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200",
};

const PEOPLE = { HS: "brand", MT: "amber", QA: "emerald", LA: "rose", TM: "amber" };

// Chuyển từ trạng thái ẩn sang trạng thái cuối khi Reveal bao ngoài hiện.
const ON_REVEAL = "transition duration-700 ease-out motion-reduce:transition-none";
const APPEAR = `translate-y-3 opacity-0 group-data-[visible=true]/reveal:translate-y-0 group-data-[visible=true]/reveal:opacity-100 ${ON_REVEAL}`;
const GROW = `origin-left scale-x-0 group-data-[visible=true]/reveal:scale-x-100 ${ON_REVEAL} duration-1000`;

// Thị sai của hero: mỗi lớp dịch theo --progress với tốc độ riêng; mặc định 0 khi không có biến.
const DRIFT = {
  back: "translate-y-[calc(var(--progress,0)*3rem)]",
  card: "translate-y-[calc(var(--progress,0)*-1.5rem)]",
  slow: "translate-y-[calc(var(--progress,0)*-4rem)]",
  mid: "translate-y-[calc(var(--progress,0)*-5.5rem)]",
  fast: "translate-y-[calc(var(--progress,0)*-7rem)]",
};

const stagger = (index, start = 200, step = 150) => ({ transitionDelay: `${start + index * step}ms` });

function Initials({ who, size = "h-8 w-8 text-xs" }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-surface ${TONES[PEOPLE[who]]}`}>
      {who}
    </span>
  );
}

function Chip({ children, className = "border-line text-ink-soft" }) {
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs ${className}`}>{children}</span>;
}

/** Khung cửa sổ ứng dụng bao quanh hình minh họa. */
function Window({ title, children }) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-1.5 border-b border-line bg-sunken px-4 py-2.5">
        {[0, 1, 2].map((dot) => (
          <span key={dot} className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        ))}
        <span className="ml-2 truncate text-xs text-ink-faint">{title}</span>
      </div>
      {children}
    </div>
  );
}

/** Vòng tiến độ: nét màu chạy từ 0 tới giá trị khi hiện. */
function ProgressRing({ value, size = 52 }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-line" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        transform="rotate(-90 32 32)"
        style={{ "--ring-from": c, "--ring-to": c * (1 - value / 100) }}
        className="stroke-brand-500 transition-[stroke-dashoffset] delay-500 duration-1000 ease-out [stroke-dashoffset:var(--ring-from)] group-data-[visible=true]/reveal:[stroke-dashoffset:var(--ring-to)] motion-reduce:transition-none"
      />
      <text x="32" y="36.5" textAnchor="middle" fontSize="13" fontWeight="700" className="fill-ink">
        {value}%
      </text>
    </svg>
  );
}

/** Mở đầu: bài tuyển của nhóm cùng các thẻ nổi (cột mốc, ứng viên mới, buổi review) trôi lệch nhau khi cuộn. */
export function HeroIllustration() {
  return (
    <div className="relative mx-auto max-w-md py-12 sm:px-6 lg:max-w-none lg:px-10">
      {/* Tấm nền nghiêng phía sau, trôi ngược chiều thẻ chính để tạo chiều sâu */}
      <div aria-hidden="true" className={`absolute inset-x-6 inset-y-4 rotate-3 rounded-[2.5rem] bg-brand-100 dark:bg-brand-500/10 ${DRIFT.back}`} />

      <div className={`card-raised relative p-6 shadow-pop sm:p-7 ${DRIFT.card}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">Nhóm đang tuyển</p>
            <h3 className="mt-1.5 text-lg font-semibold leading-snug text-ink">Hệ thống đặt lịch phòng khám</h3>
            <p className="mt-1 text-sm text-ink-faint">Software Engineering · Học kỳ Fall</p>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            Còn 2 vị trí
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {["Frontend Developer", "QA / Tester"].map((position) => (
            <Chip key={position} className="border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
              {position}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {["react", "typescript", "tailwind", "jest"].map((skill) => (
            <Chip key={skill}>{skill}</Chip>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {["HS", "MT", "QA"].map((who) => (
                <Initials key={who} who={who} />
              ))}
            </div>
            <span className="text-xs text-ink-faint">3/5 thành viên</span>
          </div>
          <span className="btn-primary px-4 py-1.5 text-xs">Ứng tuyển</span>
        </div>
      </div>

      {/* Tiến độ cột mốc, góc trên phải */}
      <div className={`card-raised absolute -top-2 right-0 hidden items-center gap-3 rounded-2xl p-3 pr-5 shadow-pop lg:flex ${DRIFT.fast}`}>
        <ProgressRing value={72} />
        <div>
          <p className="text-xs text-ink-faint">Cột mốc 2</p>
          <p className="text-sm font-semibold text-ink">Bản thử nghiệm</p>
        </div>
      </div>

      {/* Ứng viên mới, góc dưới trái */}
      <div className={`card-raised absolute -bottom-6 left-0 hidden w-64 rounded-2xl p-4 shadow-pop sm:block lg:-left-2 ${DRIFT.slow}`}>
        <div className="flex items-center gap-3">
          <Initials who="LA" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">Lan Anh vừa ứng tuyển</p>
            <p className="text-xs text-ink-faint">Frontend · Phù hợp 92%</p>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
          <div className={`h-full w-[92%] rounded-full bg-emerald-500 delay-700 ${GROW}`} />
        </div>
      </div>

      {/* Buổi review sắp tới của nhóm (Lịch đồ án), góc dưới phải, ngay dưới mép thẻ chính để không che nút.
          Chỉ hiện từ xl: ở lg cột phải quá hẹp, thẻ này sẽ chạm thẻ ứng viên. */}
      <div
        className={`absolute -bottom-4 right-0 hidden items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 pr-5 shadow-pop dark:border-amber-900 dark:bg-amber-950 xl:flex ${DRIFT.mid}`}
      >
        <span className="icon-tile h-10 w-10 bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200">
          <CalendarCheck size={18} />
        </span>
        <div>
          <p className="text-xs text-amber-800 dark:text-amber-300">Review 2 · Thứ Ba</p>
          <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">08:00 · Phòng P.301</p>
        </div>
      </div>
    </div>
  );
}

const MILESTONES = [
  { label: "Đề xuất", done: true },
  { label: "Đặc tả", done: true },
  { label: "Thử nghiệm", current: true },
  { label: "Bảo vệ" },
];

const TAGS = {
  backend: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  frontend: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  qa: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
};

const COLUMNS = [
  {
    title: "Cần làm",
    dot: "bg-ink-faint",
    tasks: [
      { title: "Thiết kế CSDL lịch hẹn", tag: "backend", who: "HS" },
      { title: "Viết test API đặt lịch", tag: "qa", who: "QA" },
    ],
  },
  {
    title: "Đang làm",
    dot: "bg-amber-500",
    tasks: [
      { title: "Màn hình chọn bác sĩ", tag: "frontend", progress: "w-2/3", who: "LA" },
      { title: "Gửi email nhắc lịch", tag: "backend", progress: "w-1/3", who: "MT" },
    ],
  },
  {
    title: "Hoàn thành",
    dot: "bg-emerald-500",
    tasks: [
      { title: "Đăng nhập bằng email", tag: "backend", done: true, who: "HS" },
      { title: "Bố cục trang chủ", tag: "frontend", done: true, who: "LA" },
    ],
  },
];

// Phần trăm điểm công việc đã hoàn thành của từng người; thanh dài nhất là người đóng góp nhiều nhất.
const CONTRIBUTIONS = [
  { who: "HS", value: 32 },
  { who: "LA", value: 28 },
  { who: "MT", value: 22 },
  { who: "QA", value: 18 },
];
const MAX_CONTRIBUTION = Math.max(...CONTRIBUTIONS.map((c) => c.value));

/** Không gian làm việc: cột mốc tô dần, bảng Kanban và báo cáo đóng góp có thanh chạy khi hiện. */
export function BoardIllustration() {
  return (
    <Window title="Không gian làm việc · Nhóm Đặt lịch">
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-ink">
            <Flag size={14} className="text-brand-600 dark:text-brand-400" /> Cột mốc của nhóm
          </span>
          <span className="flex items-center gap-1.5 text-ink-faint">
            <CalendarDays size={14} /> còn 12 ngày
          </span>
        </div>
        <ol className="mt-4 grid grid-cols-4">
          {MILESTONES.map((m, i) => (
            <li key={m.label} className="relative flex flex-col items-center">
              {i > 0 && (
                <span className="absolute right-1/2 top-2.5 h-0.5 w-full overflow-hidden bg-line">
                  {(m.done || m.current) && <span style={stagger(i, 0, 250)} className={`block h-full bg-brand-500 ${GROW}`} />}
                </span>
              )}
              <span
                className={`relative flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                  m.done
                    ? "border-brand-500 bg-brand-500 text-white"
                    : m.current
                      ? "border-brand-500 bg-surface ring-4 ring-brand-100 dark:ring-brand-500/20"
                      : "border-line-strong bg-surface"
                }`}
              >
                {m.done && <Check size={11} strokeWidth={3} />}
                {m.current && <span className="h-2 w-2 rounded-full bg-brand-500" />}
              </span>
              <span className={`mt-2 text-[11px] ${m.current ? "font-semibold text-ink" : "text-ink-faint"}`}>{m.label}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-4 bg-canvas p-5 sm:grid-cols-3">
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-ink-faint">
              <span className={`h-2 w-2 rounded-full ${col.dot}`} />
              {col.title}
              <span className="ml-auto">{col.tasks.length}</span>
            </p>
            <div className="space-y-3">
              {col.tasks.map((task) => (
                <div key={task.title} className="rounded-xl border border-line bg-surface p-3">
                  <p className={`text-sm leading-snug ${task.done ? "text-ink-faint line-through" : "text-ink"}`}>{task.title}</p>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${TAGS[task.tag]}`}>{task.tag}</span>
                    <Initials who={task.who} size="h-6 w-6 text-[10px]" />
                  </div>
                  {task.progress && (
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-sunken">
                      <div className={`h-full rounded-full bg-amber-500 delay-500 ${task.progress} ${GROW}`} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Báo cáo đóng góp; flex-1 để phần này nhận chỗ trống khi thẻ bị kéo cao theo hàng của lưới. */}
      <div className="flex-1 border-t border-line px-5 py-4">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-ink">
            <ChartColumn size={14} className="text-brand-600 dark:text-brand-400" /> Đóng góp của thành viên
          </span>
          <span className="text-ink-faint">theo điểm công việc</span>
        </div>
        <ul className="mt-3 space-y-2.5">
          {CONTRIBUTIONS.map((c, i) => (
            <li key={c.who} className="flex items-center gap-3">
              <Initials who={c.who} size="h-6 w-6 text-[10px]" />
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                <div style={{ width: `${(c.value / MAX_CONTRIBUTION) * 100}%`, ...stagger(i, 300, 150) }} className={`h-full rounded-full bg-brand-500 ${GROW}`} />
              </div>
              <span className="w-9 text-right text-xs font-semibold text-ink-soft">{c.value}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Window>
  );
}

/** Nhắn tin và phản hồi của mentor: từng tin hiện lần lượt khi cuộn tới. */
export function ChatIllustration() {
  return (
    <Window title="Nhắn tin · Nhóm Đặt lịch">
      <div className="space-y-4 p-5">
        <div style={stagger(0, 300, 350)} className={`flex items-end gap-2.5 ${APPEAR}`}>
          <Initials who="TM" />
          <div className="max-w-[80%] rounded-2xl rounded-bl-md bg-sunken px-4 py-2.5 text-sm leading-relaxed text-ink">
            Nhóm cập nhật sơ đồ use case trước buổi review thứ Năm nhé.
          </div>
        </div>
        <div style={stagger(1, 300, 350)} className={`flex justify-end ${APPEAR}`}>
          <div className="max-w-[80%] rounded-2xl rounded-br-md bg-brand-500 px-4 py-2.5 text-sm leading-relaxed text-white">
            Dạ, em đã đẩy bản mới lên backlog ạ.
          </div>
        </div>
        <div
          style={stagger(2, 300, 350)}
          className={`rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900 dark:bg-amber-950 ${APPEAR}`}
        >
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <BadgeCheck size={14} /> Phản hồi của mentor
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">Phần đặc tả rõ ràng. Cần bổ sung luồng hủy lịch hẹn.</p>
        </div>
        <div style={stagger(3, 300, 350)} className={`flex items-center gap-2.5 ${APPEAR}`}>
          <Initials who="LA" size="h-7 w-7 text-[10px]" />
          <span className="flex gap-1 rounded-full bg-sunken px-3 py-2.5">
            {[0, 1, 2].map((dot) => (
              <span key={dot} className="h-1.5 w-1.5 rounded-full bg-ink-faint" />
            ))}
          </span>
          <span className="text-xs text-ink-faint">Lan Anh đang soạn tin…</span>
        </div>
      </div>
    </Window>
  );
}

const MATCHES = [
  { label: "Bài tuyển · Frontend Developer", value: 92 },
  { label: "Đề tài · Đặt lịch phòng khám", value: 81 },
  { label: "Ứng viên · QA / Tester", value: 67 },
];

/** Gợi ý phù hợp: thanh "Phù hợp %" chạy tới giá trị khi hiện. */
export function MatchIllustration() {
  return (
    <ul className="space-y-2.5">
      {MATCHES.map((m, i) => (
        <li key={m.label} className="rounded-2xl border border-line bg-canvas px-3.5 py-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="truncate font-medium text-ink">{m.label}</span>
            <span className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-300">{m.value}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken">
            <div style={{ width: `${m.value}%`, ...stagger(i, 250, 200) }} className={`h-full rounded-full bg-emerald-500 ${GROW}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const REVIEWS = [
  { name: "Review 1", date: "20/10", state: "Đã qua", tone: "bg-sunken text-ink-faint" },
  { name: "Review 2", date: "08/12", state: "Đang diễn ra", tone: TONES.emerald },
  { name: "Bảo vệ đồ án", date: "28/12", state: "Sắp tới", tone: TONES.amber },
];

/** Lịch đồ án: các mốc review và bảo vệ của học kỳ, hiện lần lượt. */
export function ScheduleIllustration() {
  return (
    <ol className="space-y-2.5">
      {REVIEWS.map((r, i) => (
        <li key={r.name} style={stagger(i)} className={`flex items-center gap-3 rounded-2xl border border-line bg-canvas px-3.5 py-2.5 ${APPEAR}`}>
          <span className="w-11 shrink-0 font-display text-sm font-bold text-ink">{r.date}</span>
          <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">{r.name}</span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.tone}`}>{r.state}</span>
        </li>
      ))}
    </ol>
  );
}

const TODOS = [
  { title: "Lời mời vào nhóm Sao Mai", label: "Cần làm ngay", dot: "bg-rose-500" },
  { title: "2 đơn ứng tuyển chờ duyệt", label: "Cần làm ngay", dot: "bg-rose-500" },
  { title: "Task “API đặt lịch” còn 2 ngày", label: "Tiếp theo", dot: "bg-amber-500" },
  { title: "Đã công bố lịch bảo vệ", label: "Để bạn biết", dot: "bg-brand-500" },
];

/** Việc cần làm và thông báo, hiện lần lượt. */
export function TodoIllustration() {
  return (
    <ul className="space-y-2.5">
      {TODOS.map((todo, i) => (
        <li key={todo.title} style={stagger(i)} className={`flex items-start gap-3 rounded-2xl border border-line bg-canvas px-3.5 py-2.5 ${APPEAR}`}>
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${todo.dot}`} />
          <div className="min-w-0">
            <p className="truncate text-sm text-ink">{todo.title}</p>
            <p className="text-[11px] text-ink-faint">{todo.label}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
