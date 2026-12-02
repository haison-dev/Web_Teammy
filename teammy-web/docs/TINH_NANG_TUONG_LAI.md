# Tính năng dự kiến làm sau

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
