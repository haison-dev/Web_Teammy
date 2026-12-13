# Hướng dẫn commit và pull request

Dùng cùng bốn mục theo thứ tự dưới đây trong nội dung commit do agent tạo và trong mô tả pull request. Giữ tiêu đề commit ngắn và theo Conventional Commits, như các commit hiện có.

1. **Làm gì?** Tóm tắt thay đổi. Với pull request, mô tả phần chênh lệch thực tế giữa nhánh nguồn và nhánh đích.
2. **Vì sao?** Nêu vấn đề hoặc yêu cầu dẫn đến thay đổi.
3. **Bằng chứng?** Ghi các kiểm tra đã chạy, kết quả và các ca còn chờ xác minh.
4. **Rủi ro và cách tắt** Nêu rủi ro và cách tắt, revert hoặc rollback phù hợp. Nếu có migration, ghi rõ tác động đến dữ liệu.

Khi tạo hoặc cập nhật pull request, dùng mẫu tại [`.github/pull_request_template.md`](.github/pull_request_template.md) và điền nội dung cho cả bốn mục.

## Bàn giao cho Codex

Claude Code sửa code, chạy kiểm tra và review; Codex lo git (commit, push, tạo PR, merge). Claude ghi việc cần làm vào
`.claude/handoff.md` (chỉ lưu trên máy). Khi được giao, Codex:

1. Đọc `.claude/handoff.md`. Không có bản bàn giao, hoặc phần "Kết quả" đã điền (việc đã xong), thì hỏi lại người dùng.
2. So `git status` với danh sách file trong bản bàn giao. Có file lạ hoặc thiếu file thì dừng và báo người dùng.
3. Chỉ `git add` đúng các file được liệt kê. Không commit `.claude/`, thư mục `docs/` ở gốc và trong từng project (chỉ lưu
   trên máy), hay file bí mật.
4. Commit bằng đúng nội dung soạn sẵn (bốn mục ở trên). Không dùng `--no-verify`, không `--amend` commit đã push,
   không force push.
5. Push nhánh làm việc, tạo PR vào nhánh đích bằng tiêu đề và mô tả soạn sẵn.
6. Chỉ merge khi bản bàn giao ghi "Merge: có" hoặc người dùng yêu cầu. Luồng nhánh: `son/*` → `dev-2` → `main`.
7. Ghi kết quả vào mục "Kết quả" cuối bản bàn giao: mã commit, link PR, đã merge chưa, lỗi nếu có.

Tạo PR và merge cần quyền GitHub (`gh` đã `gh auth login`, hoặc tài khoản GitHub đã kết nối). Không có quyền thì dừng
sau bước push và gửi người dùng link tạo PR.
