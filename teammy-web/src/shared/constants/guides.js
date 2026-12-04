// Nội dung "HDSD" (hướng dẫn sử dụng) của các luồng phức tạp, hiển thị bằng shared/components/ui/Guide.jsx.
// Câu chữ phải khớp quy tắc nghiệp vụ ở backend; đổi quy tắc thì sửa luôn ở đây.
// Mỗi mục: { title, intro?, steps: (string | { title, text })[], tip? }

export const GUIDES = {
  forumModeration: {"title":"Kiểm duyệt diễn đàn","steps":["Lọc báo cáo theo trạng thái, nguồn hoặc chỉ xem tài khoản tái phạm. Bấm Xử lý để bỏ qua, gỡ bài, cảnh cáo hoặc khóa tài khoản, kèm lý do.","Lịch sử tài khoản cho thấy các lần cảnh cáo và lệnh khóa; lệnh khóa còn hiệu lực có thể mở sớm.","Từ ngữ kiểm duyệt: mức Chặn đăng từ chối bài ngay, mức Đánh dấu vẫn cho đăng nhưng tạo báo cáo để xem lại. Có thể nhập nhiều từ bằng tệp Excel."]},
  forum: {"title":"Sử dụng diễn đàn","steps":["Trưởng nhóm đăng bài tuyển trong thời gian tự lập nhóm. Sinh viên chưa có nhóm có thể đăng hồ sơ hoặc ứng tuyển.","Mở chuông để theo dõi lời mời. Nếu thấy bài vi phạm, nhấn Báo cáo bài này và nêu lý do."]},
  messages: {"title":"Sử dụng tin nhắn","steps":["Chọn cuộc trò chuyện ở danh sách bên trái. Dùng bộ lọc để đổi giữa tin cá nhân và nhóm.","Mở hồ sơ người dùng để bắt đầu một cuộc trò chuyện mới."]},
  profile: {"title":"Cập nhật hồ sơ","steps":["Mở tab Cài đặt để sửa thông tin của mình. Sinh viên chọn vị trí mong muốn và ít nhất ba kỹ năng."]},
  mentorInvitePage: {"title":"Xử lý lời mời hướng dẫn","steps":["Xem nhóm và đề tài trong thẻ lời mời trước khi chấp nhận hoặc từ chối.","Chỉ nhận lời mời khi còn suất hướng dẫn trong học kỳ."]},
  mentorDiscover: {"title":"Tìm nhóm hướng dẫn","steps":["Lọc nhóm đang tuyển, xem thành viên và tiến độ.","Chọn đề tài trong cùng học kỳ và gửi đề nghị hướng dẫn cho trưởng nhóm."]},
  semesterManage: {"title":"Quản lý học kỳ","steps":["Tạo học kỳ, đặt mốc tự lập nhóm và tự chọn đề tài, rồi kích hoạt kỳ phù hợp.","Dùng trang Sinh viên để ghi danh. Kích hoạt học kỳ không chuyển toàn bộ sinh viên sang kỳ mới."]},
  importTopics: {"title":"Nhập đề tài","steps":["Tải mẫu và điền đầy đủ cột bắt buộc, sau đó tải tệp lên.","Rà lỗi theo từng dòng trong bản xem trước trước khi gửi dữ liệu."]},
  importUsers: {"title":"Nhập người dùng","steps":["Dùng tệp mẫu cho tài khoản cán bộ. Sinh viên được ghi danh ở trang Sinh viên theo học kỳ.","Tệp kết quả chứa mật khẩu tạm. Gửi riêng từng mật khẩu và xóa tệp sau khi bàn giao."]},
  moderateGroups: {"title":"Điều phối nhóm","steps":["Mở workspace của nhóm và vào tab Thành viên để gán đề tài, mentor hoặc can thiệp vòng đời.","Nhóm cần ít nhất bốn thành viên cùng đề tài và mentor để kích hoạt đặc biệt. Khi đóng nhóm cũng cần ít nhất bốn thành viên."]},
  groupMonitoring: {
    title: "Giám sát nhóm",
    steps: [
      "Chọn học kỳ để xem các nhóm cần theo dõi, tình trạng mentor và sinh viên chưa có nhóm.",
      "Bấm tên nhóm để xem công việc, tiến độ, đánh giá, nhận xét và nhật ký.",
    ],
  },
  today: {
    title: "Trang Việc cần làm hoạt động thế nào?",
    intro: "Hệ thống gom mọi thứ đang chờ bạn vào một chỗ, việc gấp nằm trên cùng.",
    steps: [
      { title: "Cần làm ngay", text: "Lời mời vào nhóm, đơn ứng tuyển chờ duyệt, bước còn thiếu để nhóm được xác nhận, task đã quá hạn." },
      { title: "Tiếp theo", text: "Những việc nên làm sớm, ví dụ mời thêm thành viên hoặc task sắp đến hạn trong 7 ngày." },
      { title: "Để bạn biết", text: "Những việc đang chờ người khác, ví dụ chờ mentor phản hồi lời mời." },
      { title: "Bấm vào việc để xử lý", text: "Mỗi việc có nút đưa thẳng tới đúng chỗ cần thao tác." },
    ],
    tip: "Danh sách tự cập nhật mỗi khi bạn quay lại trang này.",
  },

  groupJourney: {
    title: "Từ lúc lập nhóm đến khi bắt đầu làm đồ án",
    intro: "Nhóm phải qua đủ các bước dưới đây theo thứ tự thì mới được xác nhận cho học kỳ.",
    steps: [
      { title: "Lập nhóm", text: "Một sinh viên tạo nhóm và trở thành trưởng nhóm. Mỗi học kỳ bạn chỉ ở trong một nhóm." },
      { title: "Tuyển đủ thành viên", text: "Trưởng nhóm mời qua email, hoặc đăng bài tuyển trên diễn đàn rồi duyệt đơn ứng tuyển." },
      { title: "Chọn đề tài", text: "Trưởng nhóm chọn đề tài ở trang Đề tài. Hệ thống gửi lời mời tới mentor phụ trách đề tài đó." },
      { title: "Mentor nhận nhóm", text: "Khi mentor chấp nhận, đề tài và mentor được gắn vào nhóm. Nếu bị từ chối, hãy chọn đề tài khác." },
      { title: "Xác nhận nhóm", text: "Đủ thành viên, có đề tài và mentor thì trưởng nhóm bấm Xác nhận nhóm để khóa nhóm cho học kỳ." },
      { title: "Làm đồ án", text: "Nhóm dùng Không gian làm việc (backlog, bảng công việc, cột mốc) và nhận phản hồi từ mentor." },
    ],
    tip: "Sau khi nhóm được xác nhận sẽ không thêm hoặc mời thành viên ra khỏi nhóm được nữa.",
  },

  createGroup: {
    title: "Lưu ý khi tạo nhóm",
    steps: [
      "Tên nhóm không được trùng với nhóm khác trong cùng học kỳ.",
      "Số thành viên tối đa phải nằm trong khoảng học kỳ cho phép. Nhóm chỉ được xác nhận khi đủ đúng số này.",
      "Nhóm lấy chuyên ngành của bạn và không đổi được sau khi tạo.",
      "Bạn sẽ là trưởng nhóm. Bài giới thiệu cá nhân của bạn trên diễn đàn sẽ được gỡ.",
    ],
    tip: "Chỉ tạo được nhóm trong thời gian lập nhóm của học kỳ.",
  },

  inviteMember: {
    title: "Mời thành viên vào nhóm",
    steps: [
      "Gõ email của sinh viên. Danh sách chỉ hiện người chưa có nhóm trong học kỳ này.",
      "Chọn đúng người rồi bấm Gửi lời mời.",
      "Lời mời hiện ở trang Việc cần làm và chuông thông báo của người được mời. Họ chấp nhận thì vào nhóm ngay.",
    ],
    tip: "Không mời thêm được khi nhóm đã đủ người, đã được xác nhận, hoặc vào đúng ngày học kỳ bắt đầu.",
  },

  reviewRequests: {
    title: "Duyệt đơn ứng tuyển và lời mời",
    steps: [
      { title: "Đơn ứng tuyển", text: "Sinh viên ứng tuyển qua bài tuyển của nhóm trên diễn đàn. Chấp nhận thì họ vào nhóm ngay." },
      { title: "Lời mời đang chờ", text: "Những lời mời nhóm đã gửi đi mà người nhận chưa trả lời." },
      "Nhóm đủ người thì các đơn còn lại không chấp nhận được nữa.",
    ],
  },

  chooseTopic: {
    title: "Chọn đề tài và mời mentor",
    intro: "Chỉ trưởng nhóm mới chọn được đề tài.",
    steps: [
      { title: "Tìm đề tài", text: "Lọc theo chuyên ngành hoặc gõ tên, kỹ năng, tên mentor." },
      { title: "Xem chi tiết", text: "Bấm vào tên đề tài để đọc mô tả, kỹ năng cần có và mentor phụ trách." },
      { title: "Chọn đề tài", text: "Viết vài dòng giới thiệu nhóm rồi gửi. Lời mời đi tới mentor của đề tài." },
      { title: "Chờ mentor", text: "Trong lúc chờ, nhóm không chọn được đề tài khác. Mentor chấp nhận thì đề tài được gắn vào nhóm." },
    ],
    tip: "Nhãn \"N nhóm đang chọn\" cho biết đề tài đó đang được bao nhiêu nhóm khác xin. Mentor chỉ nhận một nhóm cho mỗi đề tài và tối đa 3 nhóm mỗi học kỳ.",
  },

  // Workspace: một mục chung và một mục cho từng tab; trang ghép mục chung + mục của tab đang mở vào một nút HDSD.
  workspace: {
    title: "Workspace dùng để làm gì?",
    intro: "Nơi cả nhóm lên kế hoạch, chia việc và cập nhật tiến độ đồ án. Mentor cũng xem được để theo dõi nhóm.",
    steps: [
      { title: "Liệt kê hạng mục (Backlog)", text: "Ghi mọi việc cần làm của đồ án thành từng hạng mục." },
      { title: "Chia giai đoạn (Cột mốc)", text: "Trưởng nhóm tạo cột mốc có hạn chót và gán hạng mục vào từng giai đoạn." },
      { title: "Giao việc (Bảng)", text: "Đưa hạng mục sắp làm lên bảng, chọn người thực hiện và hạn cho từng công việc." },
      { title: "Cập nhật tiến độ", text: "Kéo thẻ sang cột kế tiếp mỗi khi bắt đầu hoặc làm xong. Mọi người thấy ngay." },
      { title: "Theo dõi", text: "Xem Dòng thời gian, Báo cáo đóng góp và nhật ký Hoạt động của nhóm." },
    ],
    tip: "Không biết làm gì tiếp? Mở tab Tổng quan: hệ thống chỉ ra bước nhóm đang ở và nút đi thẳng tới đó.",
  },
  workspaceBoard: {
    title: "Dùng bảng công việc",
    steps: [
      "Mỗi cột là một trạng thái (To do, In progress, Review, Done). Kéo thẻ giữa các cột để đổi trạng thái.",
      "Bấm vào thẻ để sửa mô tả, độ ưu tiên, hạn, người thực hiện và bình luận.",
      "Nút \"+ Tạo công việc\" dưới mỗi cột tạo việc ngay trong cột đó; nút Tạo ở đầu trang mở form đầy đủ.",
      "Trưởng nhóm thêm, đổi tên hoặc xóa cột; cột đánh dấu \"hoàn thành\" được tính là việc đã xong.",
    ],
    tip: "Gõ vào ô tìm kiếm hoặc chọn độ ưu tiên để lọc thẻ; tab Danh sách xem cùng dữ liệu dạng bảng.",
  },
  workspaceBacklog: {
    title: "Dùng backlog",
    steps: [
      "Bấm Thêm mục, ghi tiêu đề, loại, độ ưu tiên và (nếu có) điểm ước lượng, hạn.",
      "Khi chuẩn bị làm, bấm \"Đưa vào bảng\" để tạo công việc từ hạng mục và chọn cột bắt đầu.",
      "Hạng mục đã lên bảng tự cập nhật trạng thái theo công việc tương ứng.",
    ],
    tip: "Backlog là danh sách mọi thứ nhóm cần làm; bảng chỉ chứa những việc đang làm trong giai đoạn hiện tại.",
  },
  workspaceMilestones: {
    title: "Dùng cột mốc",
    steps: [
      "Trưởng nhóm tạo cột mốc cho từng giai đoạn, đặt ngày hoàn thành dự kiến.",
      "Gán các hạng mục backlog vào cột mốc; thanh tiến độ tính theo số hạng mục đã xong.",
      "Cột mốc quá hạn mà còn việc dở: gia hạn, hoặc chuyển việc chưa xong sang cột mốc khác.",
    ],
  },
  memberPerformance: {
    title: "Điểm đánh giá được tính thế nào?",
    intro: "Điểm 0–100 tính tự động từ công việc trên bảng, cập nhật ngay khi có người giao việc hoặc kéo thẻ.",
    steps: [
      { title: "Độ phức tạp", text: "Mỗi công việc có điểm: story point của hạng mục backlog liên kết, nếu không có thì theo độ ưu tiên (Cao 5, Trung bình 3, Thấp 1). Việc nhiều người làm thì điểm chia đều." },
      { title: "Đóng góp (50%)", text: "Điểm đã hoàn thành so với phần chia đều của nhóm. Làm bằng hoặc hơn phần của mình là đủ 50 điểm." },
      { title: "Hoàn thành (30%)", text: "Điểm đã hoàn thành trên tổng điểm được giao." },
      { title: "Đúng hạn (20%)", text: "Việc có hạn làm xong đúng hạn trên tổng việc có hạn đã xong hoặc đang quá hạn. Chưa có việc có hạn thì không bị trừ." },
      { title: "Xếp loại", text: "Từ 85: Xuất sắc · 70–84: Tốt · 50–69: Đạt · dưới 50: Cần cải thiện. Chưa được giao việc thì chưa chấm." },
    ],
    tip: "Việc chỉ được tính là xong khi nằm ở cột đánh dấu \"hoàn thành\". Hãy giao người thực hiện và đặt hạn cho từng công việc để điểm phản ánh đúng.",
  },
  workspaceTracking: {
    title: "Theo dõi tiến độ",
    steps: [
      { title: "Dòng thời gian", text: "Các cột mốc theo thời gian và tiến độ của từng cột mốc." },
      { title: "Báo cáo", text: "Tổng hợp công việc theo trạng thái và điểm đóng góp của từng thành viên." },
      { title: "Đánh giá", text: "Điểm hiệu suất của từng thành viên theo việc được giao, độ phức tạp và tiến độ." },
      { title: "Hoạt động", text: "Nhật ký ai làm gì, khi nào; cập nhật theo thời gian thực." },
    ],
  },

  mentors: {
    title: "Tìm và liên hệ mentor",
    intro: "Trao đổi trước với mentor giúp nhóm chọn đúng đề tài và tăng khả năng được nhận.",
    steps: [
      { title: "Lọc mentor", text: "Tìm theo tên, lĩnh vực chuyên môn, bộ môn hoặc tên đề tài; lọc theo chuyên ngành hoặc chỉ xem người còn nhận nhóm." },
      { title: "Xem số nhóm", text: "Mỗi mentor hướng dẫn tối đa 3 nhóm trong một học kỳ. Mentor đã đủ 3 nhóm sẽ không nhận thêm lời mời." },
      { title: "Nhắn tin", text: "Bấm Nhắn tin để mở cuộc trò chuyện. Ô nhập đã có sẵn lời chào theo nhóm và đề tài của bạn; sửa lại rồi gửi." },
      { title: "Chọn đề tài", text: "Khi đã thống nhất, trưởng nhóm vào trang Đề tài để chọn đề tài của mentor đó và gửi lời mời chính thức." },
    ],
    tip: "Nhắn ngắn gọn: nhóm là ai, quan tâm đề tài nào, muốn hỏi gì. Đừng nhắn cùng lúc cho quá nhiều mentor.",
  },

  mentorRequests: {
    title: "Mentor tự đề nghị hướng dẫn",
    steps: [
      "Mentor có thể chủ động đề nghị hướng dẫn nhóm của bạn kèm một đề tài.",
      "Chấp nhận thì đề tài và mentor được gắn vào nhóm ngay; các lời mời khác đang chờ sẽ bị hủy.",
    ],
  },
};
