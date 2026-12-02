// Trang tạm trong lúc dựng lại giao diện. Hiện tên trang và những gì hook của trang cung cấp,
// để khi thiết kế biết sẵn dữ liệu và hành động nào dùng được. Xóa khi trang có giao diện mới.

const describe = (value) => {
  if (typeof value === "function") return "function";
  if (Array.isArray(value)) return `array(${value.length})`;
  if (value === null) return "null";
  if (typeof value === "object") return "object";
  const text = String(value);
  return `${typeof value}: ${text.length > 40 ? `${text.slice(0, 40)}…` : text}`;
};

export default function PagePlaceholder({ title, hook, data = {}, children }) {
  return (
    <section className="mx-auto max-w-5xl p-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      {hook && <p className="mt-1 text-sm text-gray-500">Logic: {hook}</p>}
      {children}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-gray-500">Dữ liệu và hành động từ hook</summary>
        <ul className="mt-2 grid grid-cols-1 gap-1 font-mono md:grid-cols-2">
          {Object.entries(data).map(([key, value]) => (
            <li key={key}>
              <span className="font-semibold">{key}</span> <span className="text-gray-500">{describe(value)}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
