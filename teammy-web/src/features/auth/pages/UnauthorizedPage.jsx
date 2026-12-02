import { Link } from "react-router-dom";

// Giao diện tạm.
export default function UnauthorizedPage() {
  return (
    <section className="mx-auto mt-16 max-w-md p-6 text-center">
      <h1 className="text-lg font-semibold">403 — Không có quyền truy cập</h1>
      <Link to="/" className="mt-4 inline-block underline">Về trang chủ</Link>
    </section>
  );
}
