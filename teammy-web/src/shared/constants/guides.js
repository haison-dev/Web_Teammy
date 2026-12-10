// Nội dung "HDSD" (hướng dẫn sử dụng) của các luồng phức tạp, hiển thị bằng shared/components/ui/Guide.jsx.
// Câu chữ phải khớp quy tắc nghiệp vụ ở backend; đổi quy tắc thì sửa luôn ở đây.
// Mỗi mục: { title, intro?, steps: (string | { title, text })[], tip? }

export const GUIDES = {
  announcements: {
    title: "Thông báo",
    steps: [
      "Mở mục Thông báo đã nhận để xem nội dung và người gửi.",
      "Mentor chọn một nhóm mình hướng dẫn để gửi thông báo. Quản trị viên gửi thông báo toàn hệ thống.",
      "Kiểm tra phạm vi người nhận trong hộp thoại xác nhận trước khi gửi.",
    ],
  },
  mentorGroupDetail: {"title":"Chi tiết nhóm hướng dẫn","steps":["Tổng quan: đề tài, tiến độ, thành viên và hoạt động gần đây của nhóm.","Đánh giá: điểm đóng góp của từng thành viên theo công việc đã giao.","Không gian làm việc: xem bảng công việc, backlog và cột mốc của nhóm (chỉ xem).","Yêu cầu: giao việc cho nhóm (ví dụ viết SRS), duyệt bài nộp Đạt hoặc Cần sửa; khi nhóm xin đóng, xác nhận hoặc từ chối ở dải thông báo trên cùng.","Sản phẩm: xem các yêu cầu nộp theo mốc của nhà trường, hạn nộp, các phiên bản nhóm đã nộp (có nhãn Trễ hạn) và tải tệp về."]},
  semesterStudents: {"title":"Sinh viên theo học kỳ","steps":["Chọn học kỳ để xem danh sách sinh viên đủ điều kiện và trạng thái tài khoản.","Tải mẫu Excel, điền email, họ tên, mã sinh viên rồi bấm Nhập danh sách. Người chưa có tài khoản được tạo tài khoản kèm mật khẩu tạm trong tệp kết quả.","Sinh viên đã có tài khoản thì tìm và thêm ở mục Thêm sinh viên đã có tài khoản. Sinh viên mất mật khẩu tạm thì bấm Cấp lại mật khẩu tạm."],"tip":"Tệp mật khẩu tạm chỉ tải được một lần. Gửi riêng cho từng sinh viên rồi xóa tệp."},
  topicManagement: {"title":"Quản lý đề tài","steps":["Thêm đề tài, nhập email mentor phụ trách (nhiều mentor ngăn cách bằng dấu phẩy).","Nhập nhiều đề tài cùng lúc bằng gói Excel ở nút Nhập Excel.","Đề tài đã có nhóm nhận thì không xóa được; muốn đổi đề tài của nhóm, dùng trang Giám sát nhóm."]},
  mentorNotifications: {"title":"Thông báo của mentor","steps":["Xem các loại thông báo bạn nhận: lời mời hướng dẫn, công việc của nhóm và yêu cầu đóng nhóm.","Bấm chuông trên thanh điều hướng để xem thông báo mới nhất."]},
  moderatorAnnouncements: {"title":"Gửi thông báo cho sinh viên","steps":["Với Thông báo chung, chọn học kỳ và chuyên ngành, sau đó chọn tất cả sinh viên hoặc tích chọn từng người.","Với thông báo nhắc nhở, chọn loại người nhận: nhóm chưa có đề tài, nhóm thiếu thành viên hoặc sinh viên chưa có nhóm.","Tích chọn người nhận ở cột trái, sửa tiêu đề và nội dung mẫu ở cột phải rồi bấm Gửi thông báo.","Bấm Dùng lại mẫu để thay nội dung đang sửa bằng nội dung mẫu."]},
  catalogMajors: {"title":"Chuyên ngành","steps":["Thêm, sửa tên chuyên ngành hoặc nhập từ Excel.","Chuyên ngành dùng để xếp sinh viên, nhóm và đề tài; nhóm chỉ nhận thành viên cùng chuyên ngành."]},
  catalogPositions: {"title":"Vị trí theo chuyên ngành","steps":["Mỗi vị trí thuộc một chuyên ngành, sinh viên chọn vị trí mong muốn trong hồ sơ.","Thêm, sửa hoặc nhập vị trí từ Excel."]},
  catalogSkills: {"title":"Danh mục kỹ năng","steps":["Kỹ năng dùng cho hồ sơ sinh viên, nhóm, đề tài và bài tuyển.","Khai báo tên gọi khác để tìm kiếm khớp cả cách viết khác nhau."]},
  adminDashboard: {"title":"Tổng quan hệ thống","steps":["Xem số tài khoản, tài khoản bị vô hiệu hóa hoặc bị khóa, lượt đăng nhập và lỗi API.","Mục Việc cần làm hiện các việc chờ admin xử lý."]},
  adminSettings: {"title":"Cấu hình hệ thống","steps":["Xem các cấu hình đang áp dụng cho hệ thống."]},
  mentorDashboard: {"title":"Bảng điều khiển của mentor","steps":["Việc cần làm hiện lời mời hướng dẫn và yêu cầu đóng nhóm đang chờ bạn.","Danh sách nhóm đang hướng dẫn kèm tiến độ và hoạt động gần nhất; bấm vào nhóm để xem chi tiết."]},
  moderatorDashboard: {"title":"Tổng quan đào tạo","steps":["Chọn học kỳ để xem số nhóm, nhóm chưa có đề tài, nhóm thiếu thành viên và sinh viên chưa có nhóm.","Mục Việc cần làm hiện nhóm cần điều phối, báo cáo vi phạm và mentor đã đủ suất."]},
  mentorGroups: {"title":"Nhóm hướng dẫn","steps":["Xem các nhóm bạn hướng dẫn, lọc theo học kỳ hoặc tìm theo tên nhóm, đề tài.","Bấm vào thẻ nhóm để xem tổng quan, đánh giá thành viên, không gian làm việc và gửi nhận xét."]},
  manageRoles: {"title":"Phân quyền","steps":["Mỗi cột là một vai trò, mỗi dòng là một quyền. Tích chọn rồi bấm Lưu ở cột của vai trò đó.","Ô có ổ khóa không đổi được: quyền giữ an toàn cho admin hoặc quyền chỉ dành cho admin.","Khôi phục mặc định đưa quyền của vai trò về bộ quyền ban đầu."],"tip":"Thay đổi có hiệu lực ngay, người dùng không cần đăng nhập lại."},
  auditLogs: {"title":"Nhật ký hệ thống","steps":["Lọc theo hành động, người thực hiện hoặc thời gian để tra cứu thao tác quan trọng.","Nhật ký mới xuất hiện tự động khi trang đang mở."]},
  reports: {"title":"Xuất báo cáo","steps":["Chọn học kỳ, chuyên ngành và loại báo cáo rồi bấm Xuất Excel."]},
  mentorTopics: {"title":"Đề tài của tôi","steps":["Xem các đề tài bạn phụ trách, kể cả đề tài đã có nhóm nhận.","Lọc theo học kỳ, chuyên ngành, trạng thái; bấm vào thẻ để xem chi tiết."]},
  manageUsers: {"title":"Quản lý người dùng","steps":["Tìm và lọc tài khoản theo vai trò, trạng thái, chuyên ngành.","Thêm tài khoản cán bộ bằng form hoặc nhập Excel; mật khẩu tạm được tải về một lần.","Các nút trên mỗi dòng: xem, sửa, đăng xuất khỏi mọi thiết bị, vô hiệu hóa."]},
  forumModeration: {"title":"Kiểm duyệt diễn đàn","steps":["Lọc báo cáo theo trạng thái, nguồn hoặc chỉ xem tài khoản tái phạm. Bấm Xử lý để bỏ qua, gỡ bài, cảnh cáo hoặc khóa tài khoản, kèm lý do.","Lịch sử tài khoản cho thấy các lần cảnh cáo và lệnh khóa; lệnh khóa còn hiệu lực có thể mở sớm.","Từ ngữ kiểm duyệt: mức Chặn đăng từ chối bài ngay, mức Đánh dấu vẫn cho đăng nhưng tạo báo cáo để xem lại. Có thể nhập nhiều từ bằng tệp Excel."]},
  forum: {"title":"Sử dụng diễn đàn","steps":["Trưởng nhóm đăng bài tuyển trong thời gian tự lập nhóm. Sinh viên chưa có nhóm có thể đăng hồ sơ hoặc ứng tuyển.","Mục Gợi ý cho bạn liệt kê bài tuyển phù hợp kỹ năng của bạn. Khi đăng bài tuyển, có thể đặt mức tối thiểu, độ quan trọng và đánh dấu kỹ năng bắt buộc.","Mở chuông để theo dõi lời mời. Nếu thấy bài vi phạm, nhấn Báo cáo bài này và nêu lý do."]},
  profile: {"title":"Cập nhật hồ sơ","steps":["Mở tab Cài đặt để sửa thông tin của mình. Sinh viên chọn vị trí mong muốn, ít nhất ba kỹ năng và mức thành thạo của từng kỹ năng (1–4). Mức thành thạo giúp hệ thống gợi ý bài tuyển, ứng viên và đề tài phù hợp."]},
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
      "Mục Gom nhóm: bấm Đề xuất gom nhóm để hệ thống chia sinh viên chưa có nhóm theo chuyên ngành, kỹ năng và vị trí Frontend/Backend. Sửa tên nhóm, đổi trưởng nhóm, bỏ nhóm không muốn tạo rồi bấm Tạo nhóm. Sinh viên chưa xếp được kèm lý do để bạn xử lý thủ công.",
    ],
    tip: "Chỉ gom được từ mốc gợi ý nhóm của học kỳ. Hệ thống kiểm tra lại khi tạo nhóm nên sinh viên đã vào nhóm khác sẽ bị từ chối.",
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
      { title: "Cập nhật tiến độ", text: "Kéo thẻ sang cột kế tiếp khi bắt đầu hoặc làm xong. Mở Lịch để xem hạn các cột mốc." },
      { title: "Theo dõi", text: "Xem Báo cáo đóng góp, Đánh giá và nhật ký Hoạt động của nhóm." },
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
  workspaceTimeline: {
    title: "Xem lịch cột mốc",
    steps: [
      "Dùng mũi tên để chuyển tháng hoặc bấm Hôm nay để quay về tháng hiện tại.",
      "Mỗi cột mốc là một thanh chạy từ ngày tạo đến hạn, phần tô đậm là tiến độ; công việc của cột mốc nằm ngay bên dưới, kèm avatar người thực hiện. Bấm thanh cột mốc để xem công việc liên quan.",
      "Giữ chuột kéo ngang để xem thanh dài hơn một tháng; lịch hiện cả tháng trước và tháng sau. Bấm Ẩn công việc để chỉ xem các cột mốc.",
    ],
  },
  workspaceTracking: {
    title: "Theo dõi tiến độ",
    steps: [
      { title: "Báo cáo", text: "Tổng hợp công việc theo trạng thái và điểm đóng góp của từng thành viên." },
      { title: "Đánh giá", text: "Điểm hiệu suất của từng thành viên theo việc được giao, độ phức tạp và tiến độ." },
      { title: "Hoạt động", text: "Nhật ký ai làm gì, khi nào; cập nhật theo thời gian thực." },
    ],
  },

  mentorSchedule: {
    title: "Lịch hẹn của mentor",
    steps: [
      { title: "Đánh dấu giờ rảnh", text: "Bấm vào các ô trên bảng tuần để chọn giờ bạn nhận họp (mỗi ô 1 giờ), rồi bấm Lưu giờ rảnh. Mỗi lần lưu áp dụng cho cả tuần đang xem." },
      { title: "Xử lý yêu cầu", text: "Trưởng nhóm của nhóm bạn hướng dẫn sẽ chọn một ô rảnh để gửi yêu cầu. Bấm Xác nhận hoặc Từ chối ở danh sách bên phải." },
      { title: "Địa điểm và link", text: "Buổi họp diễn ra ngoài Teammy. Bấm Sửa thông tin để ghi địa điểm hoặc dán link Meet, Zoom, Teams." },
      { title: "Lặp lại và nghỉ ngày", text: "Bấm tên ngày (T2, T3...) để chọn hoặc bỏ cả ngày. Lưu xong, bấm Lặp lại các tuần sau để chép giờ rảnh sang tối đa 12 tuần; tuần nào cần nghỉ thì mở tuần đó và bỏ ngày ấy." },
      { title: "Dời lịch", text: "Bấm Dời lịch ở một lịch hẹn rồi chọn ô rảnh mới trên bảng. Lịch do bạn dời được xác nhận luôn; lịch do nhóm dời cần bạn xác nhận lại." },
    ],
    tip: "Giờ đã có lịch hẹn không bỏ đánh dấu được; hãy hủy lịch hẹn trước.",
  },
  bookMentor: {
    title: "Đặt lịch hẹn với mentor",
    steps: [
      { title: "Chọn giờ", text: "Ô xanh là giờ mentor đang rảnh. Ô xám \"Đã kín\" là giờ nhóm khác đã đặt; ô trống là giờ mentor không nhận họp." },
      { title: "Gửi yêu cầu", text: "Trưởng nhóm bấm ô xanh, nhập chủ đề, chọn họp trực tiếp (ghi địa điểm) hoặc trực tuyến (dán link https://) rồi gửi." },
      { title: "Chờ xác nhận", text: "Mentor xác nhận hoặc từ chối; bạn nhận thông báo ở chuông. Trưởng nhóm có thể sửa thông tin, hủy lịch hoặc Dời lịch sang ô rảnh khác (mentor phải xác nhận lại)." },
    ],
    tip: "Chỉ đặt lịch được với mentor đang hướng dẫn nhóm của bạn.",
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
  mySchedule: {
    title: "Lịch đồ án",
    steps: [
      "Cột trái là các mốc chính thức của học kỳ (review, bảo vệ), đánh dấu đã qua, đang diễn ra hoặc sắp tới.",
      "Cột phải là các buổi của bạn: ngày, giờ, phòng và giảng viên nếu là buổi review. Lọc theo mốc hoặc theo ngày.",
      "Buổi bảo vệ hiển thị ngày và phòng. Giờ chỉ hiện khi nhà trường đã công bố.",
    ],
    tip: "Khi nhà trường đổi giờ hoặc phòng, bạn nhận thông báo ở chuông.",
  },
  scheduleManagement: {
    title: "Quản lý lịch đồ án",
    steps: [
      "Chọn học kỳ, bấm Thêm mốc để tạo Review 1, Review 2, Bảo vệ kèm khoảng ngày diễn ra.",
      "Chọn mốc rồi bấm Xếp buổi. Review cần ít nhất một giảng viên. Mỗi nhóm có một buổi bảo vệ trong mốc và có thể để trống giờ khi trường chưa công bố.",
      "Lịch quản lý và tệp Excel dùng giờ Việt Nam. Khi nhập Excel, dùng ô ngày giờ hoặc nhập theo dạng yyyy-MM-dd và HH:mm. Với buổi bảo vệ chưa có giờ, để trống cả hai ô giờ và ô giảng viên.",
      "Teammy chặn trùng phòng, trùng nhóm và trùng giảng viên trong cùng khung giờ. Nhóm gặp lại cùng giảng viên trong một mốc review chỉ bị cảnh báo.",
      "Mỗi mốc có phần Yêu cầu nộp: bấm Thêm yêu cầu, chọn loại bài nộp (tệp, link hoặc một trong hai), hạn nộp theo giờ của bạn và có cho nộp lại hay không. Yêu cầu đã có bài nộp thì không đổi loại hay xóa được.",
      "Tab Sản phẩm là bảng nhóm × yêu cầu: v{n} là phiên bản mới nhất đã nộp (kèm nhãn trễ nếu nộp sau hạn), Quá hạn là nhóm chưa nộp mà hạn đã qua. Chỉ trưởng nhóm nộp bài.",
    ],
    tip: "Buổi đã diễn ra được giữ lại làm lịch sử, không sửa hay xóa được.",
  },
};
