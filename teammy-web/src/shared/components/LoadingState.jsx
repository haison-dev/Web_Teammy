// Trạng thái đang tải, giao diện tạm.
export default function LoadingState({ fullscreen = false, message = "Loading..." }) {
  return (
    <div role="status" aria-busy="true" className={`flex justify-center p-10 text-gray-500 ${fullscreen ? "min-h-screen items-center" : ""}`}>
      {message}
    </div>
  );
}
