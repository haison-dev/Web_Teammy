// Nội dung "HDSD" (hướng dẫn sử dụng) của các luồng phức tạp, hiển thị bằng shared/components/ui/Guide.jsx.
// Câu chữ phải khớp quy tắc nghiệp vụ ở backend; đổi quy tắc thì sửa luôn ở đây.
// Mỗi mục: { title, intro?, steps: (string | { title, text })[], tip? }

export const GUIDES = {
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
    tip: "Nhãn \"N nhóm đang chọn\" cho biết đề tài đó đang được bao nhiêu nhóm khác xin. Mentor chỉ nhận một nhóm cho mỗi đề tài.",
  },

  mentorRequests: {
    title: "Mentor tự đề nghị hướng dẫn",
    steps: [
      "Mentor có thể chủ động đề nghị hướng dẫn nhóm của bạn kèm một đề tài.",
      "Chấp nhận thì đề tài và mentor được gắn vào nhóm ngay; các lời mời khác đang chờ sẽ bị hủy.",
    ],
  },
};
