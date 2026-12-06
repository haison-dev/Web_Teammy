# Teammy · Checklist chức năng và review code

Phạm vi là thay đổi trên `son/module-1.0` tại `f7414c8`, so với điểm tách `a14ffee` từ `origin/dev` có sẵn trong repo. Nhánh có 60 commit riêng và thay đổi 605 tệp. Review tĩnh tập trung vào migration, vòng nộp bài, lịch hẹn và các luồng có ghi đồng thời. Các ô chức năng bên dưới là ca kiểm thử cần chạy bằng dữ liệu thử nghiệm.

## 1. Tài khoản, hồ sơ và phân quyền

- [ ] Admin tạo cán bộ, tải tệp mật khẩu tạm và đăng nhập lần đầu. Mật khẩu tạm hết hạn phải bị từ chối. Người dùng còn phải đổi mật khẩu chỉ vào được luồng dành cho việc đổi mật khẩu.
- [ ] Đăng nhập trên hai trình duyệt rồi bấm **Đăng xuất mọi thiết bị** trong Hồ sơ. Kiểm tra cả yêu cầu API kế tiếp và kết nối SignalR đang mở. Lặp lại với đặt lại mật khẩu, đổi vai trò hoặc vô hiệu hóa tài khoản.
- [ ] Thay đổi quyền của vai trò khi người dùng đang mở ứng dụng. Menu, route và API phản ánh quyền mới. Admin chỉ có `business.view` xem được trang nghiệp vụ và bị từ chối khi ghi dữ liệu. Người ngoài nhóm bị từ chối truy cập nội dung riêng của nhóm.

## 2. Học kỳ, danh mục và đề tài

- [ ] Tạo, kích hoạt học kỳ và cấu hình các mốc theo thứ tự. Thử tại ngày cuối từng giai đoạn, ngày kế tiếp và sát nửa đêm theo giờ Việt Nam.
- [ ] Nhập danh sách sinh viên có cả hồ sơ mới, hồ sơ cũ và sinh viên đang có nhóm. Xác minh dòng thành công, dòng lỗi, học kỳ hiện tại và đối tượng được cấp mật khẩu tạm.
- [ ] Cập nhật ngành, vị trí, kỹ năng và nhập đề tài. Xác minh đề tài hiện đúng trong danh sách của mentor phụ trách và việc phân công tuân theo giới hạn mentor trong học kỳ.

## 3. Nhóm, tuyển thành viên và gợi ý theo kỹ năng

- [ ] Tạo nhóm, đăng bài tuyển hoặc bài tìm nhóm, gửi lời mời, nộp đơn, rút đơn và duyệt. Khi hai lượt duyệt cạnh tranh chỗ cuối, sĩ số vẫn đúng và các đơn, lời mời liên quan được cập nhật.
- [ ] Rời nhóm, loại thành viên và chuyển trưởng nhóm. Kiểm tra danh sách **Nhóm của tôi**, người có quyền thao tác và cảnh báo khi nhóm tụt dưới sĩ số tối thiểu.
- [ ] Mentor xin hướng dẫn hoặc nhận lời mời. Kiểm tra điều kiện đề tài, đủ sĩ số khi kích hoạt, yêu cầu đóng nhóm và quyết định của mentor.
- [ ] So sánh phương án gợi ý với hồ sơ kỹ năng, chuyên ngành và giới hạn sĩ số. Dùng phương án đã cũ sau khi một sinh viên vào nhóm khác. Xác nhận phải báo xung đột và giao dịch tạo nhóm phải được hoàn tác đầy đủ.

## 4. Giám sát và can thiệp nhóm

- [ ] Moderator giám sát theo học kỳ, mở workspace và xem nhật ký. Kiểm tra quyền xem dữ liệu và quyền thực hiện từng thao tác can thiệp độc lập.
- [ ] Xếp, chuyển, loại thành viên, đổi trưởng nhóm, gộp và giải tán nhóm. Xác minh lý do, nhật ký, sĩ số và xử lý đơn hoặc lời mời đang chờ.
- [ ] Đổi đề tài, đổi mentor và can thiệp vòng đời. Kiểm tra đồng thời dữ liệu của nhóm, đề tài và số nhóm của mentor.

## 5. Workspace, Kanban, tệp và chat

- [ ] Tạo backlog, đưa lên Kanban, giao việc, kéo thả và đổi tên cột. Lọc, phân trang theo cột với task cũ có `status` lệch cột. Đối chiếu số lượng và nội dung giữa danh sách và Kanban.
- [ ] Dời công việc chưa xong khỏi cột mốc quá hạn. Việc đã hoàn thành giữ nguyên. Kiểm tra quyền ghi khi nhóm chờ đóng hoặc đã đóng.
- [ ] Bình luận, sửa, xóa và tải tệp theo vai trò. Kiểm tra tệp vượt kích thước, tải lại sau khi cập nhật và trường hợp tệp đã bị xóa.
- [ ] Mở workspace và chat trên hai tab. Kiểm tra cập nhật qua SignalR, kết nối lại, quyền vào kênh của người xem chỉ đọc và quyền xem điểm của mình hoặc toàn nhóm.

## 6. Lịch hẹn mentor

- [ ] Mentor đặt giờ rảnh theo tuần, chọn cả ngày và lặp sang các tuần sau. Kiểm tra giờ đã đặt, giờ trong quá khứ, đổi tuần và hiển thị múi giờ.
- [ ] Trưởng nhóm đặt hẹn. Mentor xác nhận hoặc từ chối. Hai bên sửa chi tiết, dời và hủy. Khi trưởng nhóm dời lịch, lịch mới phải chờ xác nhận. Nhóm khác chỉ thấy khung giờ bận.
- [ ] Hai nhóm đặt cùng một mentor hoặc cùng một nhóm đặt với hai mentor trong cùng khung giờ. Với mỗi ràng buộc, chỉ một lượt được giữ. Kiểm tra cả hai lượt dời lịch đồng thời. Xem R4.

## 7. Yêu cầu mentor và bài nộp

- [ ] Mentor giao yêu cầu. Thành viên nộp bằng link hoặc tệp. Mentor yêu cầu sửa kèm lời nhận xét. Thành viên nộp lại và mentor duyệt. Kiểm tra hạn nộp, các phiên bản và quyền xem hoặc tải tệp.
- [ ] Nâng cấp bản sao cơ sở dữ liệu có phản hồi mentor cũ. Xác minh vẫn truy xuất được lịch sử đã đồng ý giữ lại. Xem R1.
- [ ] Mô phỏng lỗi ghi nhật ký hoặc gửi thông báo sau khi bài nộp đã lưu. Bài nộp và tệp phải còn tải được. Xem R2.
- [ ] Gửi hai bài nộp đồng thời, gồm trường hợp một lượt tải tệp chậm. Chỉ một bài được nhận trong mỗi vòng. Kiểm tra thêm việc hủy trong lúc đang nộp hoặc duyệt. Xem R3.

## 8. Diễn đàn, kiểm duyệt và thông báo

- [ ] Kiểm tra từ cấm, báo cáo trùng, xử lý báo cáo và tái phạm. Đối chiếu trạng thái bài, tài khoản, lịch sử và thông báo cho moderator.
- [ ] Gửi thông báo theo toàn hệ thống, học kỳ, nhóm hoặc đối tượng cụ thể trong phạm vi quyền. So sánh danh sách xem trước với người nhận thực tế trên màn hình thông báo, chuông và SignalR.
- [ ] Mở diễn đàn trên hai tab, thay đổi một bài hoặc đơn ứng tuyển và xác minh dữ liệu cập nhật nhất quán. Kiểm tra kết nối lại sau khi ngắt mạng.

## 9. Dashboard, việc cần làm và báo cáo

- [ ] Đối chiếu dashboard hệ thống và đào tạo với một học kỳ có dữ liệu mẫu. Kiểm tra quyền xem, bộ lọc và số liệu khi học kỳ trống.
- [ ] Đối chiếu **Việc cần làm** với lời mời, đơn, hạn và trạng thái nhóm. Kiểm tra liên kết từ mục nhắc việc hoặc thông báo đến đúng màn hình.
- [ ] Xuất Excel theo bộ lọc đã chọn. Kiểm tra đối tượng xuất, tổng số dòng, tiếng Việt và tên tệp. Kiểm tra bố cục trên màn hình nhỏ và các trạng thái tải, trống, lỗi.

## Kết quả review

### R1 · P1 · Migration xóa lịch sử phản hồi mentor

`Up` xóa `group_feedback` trước khi tạo các bảng yêu cầu và không chuyển dữ liệu. `Down` chỉ tạo lại bảng rỗng. Nếu có phản hồi từ phiên bản trước, lịch sử bị mất khi nâng cấp. Bổ sung bước lưu trữ hoặc chuyển đổi dữ liệu đã thống nhất, rồi đối chiếu số bản ghi trên bản sao SQL Server trước khi phát hành. [Migration thay phản hồi bằng yêu cầu](teammy-api/Teammy.Infrastructure/Persistence/Migrations/20261205135446_ReplaceFeedbackWithMentorRequests.cs#L14)

### R2 · P1 · Lỗi thông báo sau commit có thể xóa tệp bài nộp

`SubmitAsync` gọi `NotifyAsync` sau khi `ExecuteAsync` đã commit, nhưng lời gọi nằm trong cùng `try` với thao tác lưu. Khi ghi nhật ký, phát realtime hoặc token hủy làm lời gọi ném lỗi, `catch` xóa các tệp trong khi cơ sở dữ liệu vẫn giữ bài nộp ở `submitted`. Giới hạn việc dọn tệp ở giai đoạn lưu thất bại và xử lý lỗi thông báo sau commit độc lập. [Xử lý nộp bài](teammy-api/Teammy.Application/MentorRequests/Services/MentorRequestService.cs#L91)

### R3 · P2 · Hai lượt nộp đồng thời có thể cùng được chấp nhận

Service đọc trạng thái trước khi tải tệp. Nếu lượt tải chậm đọc `open` trước khi lượt đầu commit nhưng vào giao dịch sau đó, `MAX(version) + 1` sẽ cấp phiên bản kế tiếp và index duy nhất vẫn chấp nhận bản ghi. Cập nhật trạng thái theo điều kiện `open` hoặc `changes_requested` ngay trong giao dịch tạo bài nộp, trả xung đột nếu trạng thái đã đổi. [Kiểm tra và ghi trạng thái](teammy-api/Teammy.Application/MentorRequests/Services/MentorRequestService.cs#L70) · [Cấp số phiên bản](teammy-api/Teammy.Infrastructure/Persistence/Repositories/MentorRequestRepository.cs#L37)

### R4 · P2 · Một nhóm có thể giữ hai lịch hẹn cùng giờ

Kiểm tra lịch theo nhóm diễn ra trước khi ghi. Hai lượt đặt cho hai mentor của cùng nhóm có thể cùng vượt qua kiểm tra. Index duy nhất hiện chỉ ràng buộc cặp mentor và giờ, nên cả hai lượt có thể thành công. Thêm ràng buộc tương ứng cho cặp nhóm và giờ ở các trạng thái `pending` hoặc `confirmed`, áp dụng cho cả đặt và dời lịch. [Kiểm tra lịch theo nhóm](teammy-api/Teammy.Application/Meetings/Services/MeetingService.cs#L99) · [Các index lịch hẹn](teammy-api/Teammy.Infrastructure/Persistence/Migrations/20261205130805_AddMentorMeetings.cs#L73)

## Kiểm tra đã chạy

- [x] Frontend ESLint (`npm run lint`).
- [x] Frontend Vite (`npm run build`). Build có hai cảnh báo Rollup về chú thích `/*#__PURE__*/` trong thư viện SignalR.
- [x] Backend biên dịch được và đạt 86/86 test trong `Teammy.Tests`. VSTest chạy thành công ngoài sandbox sau khi kết nối testhost trong sandbox bị timeout.
- [ ] Chạy migration trên bản sao SQL Server có dữ liệu, kiểm tra các thao tác đồng thời và chạy luồng nghiệp vụ trên trình duyệt.

## Bản sửa R1–R4 trên `son/module-1.0`

- R1. Khi nâng cấp, phản hồi cũ được giữ nguyên trong `teammy.group_feedback_archive` để tra cứu qua SQL. Rollback khôi phục dữ liệu vào `teammy.group_feedback`. Nếu bản migration cũ đã chạy và đã xóa dữ liệu, cần bản sao lưu từ trước lần nâng cấp đó để khôi phục lịch sử.
- R2. Sau khi bài nộp đã commit, lỗi gửi thông báo chỉ được ghi log. Tệp chỉ được dọn khi thao tác lưu bài thất bại.
- R3. Nộp, duyệt và hủy kiểm tra trạng thái và thời điểm cập nhật trước khi ghi. Một lượt ghi dựa trên phiên bản cũ nhận xung đột.
- R4. SQL Server giới hạn một lịch đang chờ hoặc đã xác nhận cho mỗi cặp nhóm và giờ. Nếu đã có lịch trùng, migration ưu tiên lịch đã xác nhận, sau đó lịch được tạo sớm nhất. Các lịch còn lại chuyển sang `cancelled` và vẫn giữ trong lịch sử.

- [x] Backend đạt 89/89 test sau bản sửa.
- [x] LocalDB giữ phản hồi cũ khi nâng cấp, khôi phục khi rollback và chặn đặt hoặc dời lịch trùng giờ. Kiểm tra hai kết nối SQL cho thấy chỉ một lượt nộp giữ được cùng phiên bản yêu cầu và lượt gửi cũ vẫn bị từ chối sau khi yêu cầu quay lại trạng thái trước đó.
