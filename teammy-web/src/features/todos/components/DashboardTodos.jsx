import { useQuery } from "@tanstack/react-query";
import { todoQueries } from "@/features/todos/api/todoQueries";
import TodoCard from "@/features/todos/components/TodoCard";

export default function DashboardTodos({ role }) {
  const { data, isPending, isError } = useQuery(todoQueries.list());
  return (
    <section className="space-y-3" aria-label="Việc cần làm">
      <h2 className="font-display text-lg font-bold">Việc cần làm</h2>
      {isPending && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      {isError && <p role="alert" className="text-sm">Không tải được việc cần làm.</p>}
      {data?.length === 0 && <p className="text-sm text-ink-soft">Chưa có việc chờ xử lý.</p>}
      {Boolean(data?.length) && <ul className="space-y-2">{data.map((todo) =>
        <TodoCard key={[todo.kind, todo.groupId, todo.targetId, todo.title].join(":")} todo={todo} role={role} />)}</ul>}
    </section>
  );
}
