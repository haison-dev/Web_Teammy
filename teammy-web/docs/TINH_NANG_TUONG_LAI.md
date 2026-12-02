# Tính năng dự kiến làm sau

## Gợi ý theo kỹ năng và gom nhóm cuối đợt tự chọn

Teammy dự kiến dùng thuật toán tính điểm trong backend C# để gợi ý bài tuyển nhóm cho sinh viên, ứng viên cho trưởng nhóm và đề tài cho nhóm. Cùng dữ liệu kỹ năng đó sẽ được dùng khi moderator gom nhóm cho sinh viên còn lẻ. Thuật toán chạy trên dữ liệu của Teammy và không cần huấn luyện mô hình hay gọi API AI.

### Cách tính điểm phù hợp

- So kỹ năng theo mã trong danh mục. Cấp độ thành thạo dùng thang 1–4, từ biết cơ bản, làm được khi có hướng dẫn, tự làm được, đến có thể hướng dẫn người khác. Mỗi kỹ năng trong yêu cầu có cấp độ tối thiểu và trọng số từ 1 đến 3.
- Backend tính điểm từng kỹ năng theo công thức `trọng số × min(cấp hiện có / cấp yêu cầu, 1)`, rồi quy tổng điểm về thang 0–100. Ví dụ, ứng viên biết Angular, JavaScript, HTML và CSS vẫn được điểm cho các kỹ năng nền tảng trong bài tuyển ưu tiên React. Khi React là điều kiện bắt buộc, backend kiểm tra điều kiện này trước khi xếp hạng.
- Khi gợi ý đề tài cho nhóm, mỗi kỹ năng lấy cấp cao nhất trong các thành viên đã vào nhóm. Kỹ năng có trong hồ sơ cũ nhưng thiếu cấp độ được ghi nhận là chưa có đủ dữ liệu để chấm cấp.
- API trả `matchPercent` cùng kết quả đã xếp hạng. Frontend chỉ hiển thị phần trăm phù hợp và ẩn chỉ số khi API trả `null`.

### Moderator gom nhóm cho sinh viên chưa có nhóm

Gần hạn tự lập nhóm, trong giai đoạn gợi ý nhóm của học kỳ, moderator bấm **Gom nhóm** để backend đề xuất cách chia những sinh viên chưa có nhóm. Backend kiểm tra sĩ số tối thiểu và tối đa theo học kỳ, rồi tìm cách phân vai để mỗi nhóm có người đảm nhận **Frontend** và **Backend**. Điểm phù hợp của nhóm dựa trên mức độ từng thành viên đáp ứng vị trí được xếp. Thuật toán ưu tiên tạo được nhiều nhóm đủ sĩ số và đủ vai trò, sau đó dùng điểm phù hợp để chọn giữa các phương án hợp lệ.

Ví dụ, với nhóm bốn người, backend chọn một người phụ trách Frontend, một người phụ trách Backend và thêm hai người phù hợp với các vị trí còn lại. Nếu danh sách sinh viên còn lẻ thiếu người đảm nhận Backend hoặc thiếu người để đạt sĩ số tối thiểu, trường hợp đó được giữ lại để moderator xử lý. Moderator xem phương án và phần trăm phù hợp trước khi xác nhận tạo nhóm. Backend kiểm tra lại tình trạng thành viên lúc xác nhận để tránh đưa một sinh viên vào hai nhóm.

## Tính năng AI (đã gỡ khỏi giao diện ngày 2026-12-02)

AI hiện không còn được sử dụng: `teammy-api` không có route `/ai/...`, `/ai-gateway/...`,
`/groups/{id}/assistant/...`. Toàn bộ code giao diện đã xóa. Code cũ nằm trong lịch sử git, xem lại bằng
`git log --diff-filter=D --name-only -- teammy-web/src/features/ai` (hoặc commit trước thay đổi này).

Nếu làm lại, cần làm **backend trước** rồi mới viết lại giao diện theo `QUY_CHUAN_FRONTEND.md`.
Các chức năng cũ:

| Chức năng | Endpoint cũ | Nằm ở |
| --- | --- | --- |
| Gợi ý bài tuyển nhóm cho sinh viên | `POST /ai/recruitment-post-suggestions` | `ForumPage` (tab nhóm) |
| Gợi ý hồ sơ ứng viên cho nhóm | `POST /ai/profile-post-suggestions` | `ForumPage` (tab cá nhân) |
| Gợi ý đề tài cho nhóm | `POST /ai/topic-suggestions` | `DiscoverTopicsPage` |
| Tự động ghép nhóm / gán đề tài (Moderator) | `POST /ai/auto-assign/teams`, `/ai/auto-assign/topic`, `/ai/auto-resolve`, `GET /ai/summary`, `/ai/options` | trang `/moderator/ai-assistant` |
| Soạn bài đăng bằng AI | `POST /ai-gateway/generate-post/group/{groupId}`, `/ai-gateway/generate-post/personal` | modal tạo bài tuyển và bài cá nhân |
| Trợ lý chat trong nhóm | `POST /groups/{id}/assistant/draft`, `/groups/{id}/assistant/commit` | hộp chat nổi ở `GroupDetailPage` |

Lưu ý khi làm lại: phản hồi AI cũ bị bọc hai lớp (`data.data`); thiết kế mới nên trả đúng `ResponseData<T>`.
