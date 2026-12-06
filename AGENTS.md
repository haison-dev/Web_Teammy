# Hướng dẫn commit và pull request

Dùng cùng bốn mục theo thứ tự dưới đây trong nội dung commit do agent tạo và trong mô tả pull request. Giữ tiêu đề commit ngắn và theo Conventional Commits, như các commit hiện có.

1. **Làm gì?** Tóm tắt thay đổi. Với pull request, mô tả phần chênh lệch thực tế giữa nhánh nguồn và nhánh đích.
2. **Vì sao?** Nêu vấn đề hoặc yêu cầu dẫn đến thay đổi.
3. **Bằng chứng?** Ghi các kiểm tra đã chạy, kết quả và các ca còn chờ xác minh.
4. **Rủi ro và cách tắt** Nêu rủi ro và cách tắt, revert hoặc rollback phù hợp. Nếu có migration, ghi rõ tác động đến dữ liệu.

Khi tạo hoặc cập nhật pull request, dùng mẫu tại [`.github/pull_request_template.md`](.github/pull_request_template.md) và điền nội dung cho cả bốn mục.
