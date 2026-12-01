namespace Teammy.Application.Topics.Dtos;

public sealed record TopicMentorDto(
    Guid   MentorId,
    string MentorName,
    string MentorEmail
);

public sealed record TopicGroupUsageDto(
    Guid GroupId,
    string GroupName,
    string Status
);

// Dạng cho GetAll
public sealed record TopicListItemDto(
    Guid   TopicId,

    // Học kỳ
    Guid   SemesterId,
    string SemesterSeason,
    int?   SemesterYear,

    // Chuyên ngành
    Guid?  MajorId,
    string? MajorName,

    // Đề tài
    string Title,
    string? Description,
    string Status,       // 'open' | 'closed' | 'archived'

    // Người tạo
    Guid   CreatedById,
    string CreatedByName,
    string CreatedByEmail,

    // Mentor
    IReadOnlyList<TopicMentorDto> Mentors,

    // Các nhóm đang gắn với đề tài này
    IReadOnlyList<TopicGroupUsageDto> Groups,

    IReadOnlyList<string> Skills,

    DateTime CreatedAt
);

// Dạng cho GetById
public sealed record TopicDetailDto(
    Guid   TopicId,

    // Học kỳ
    Guid   SemesterId,
    string SemesterSeason,
    int?   SemesterYear,

    // Chuyên ngành
    Guid?  MajorId,
    string? MajorName,

    // Đề tài
    string Title,
    string? Description,
    string Status,

    // Người tạo
    Guid   CreatedById,
    string CreatedByName,
    string CreatedByEmail,

    // Mentor
    IReadOnlyList<TopicMentorDto> Mentors,

    // Các nhóm đang gắn với đề tài này
    IReadOnlyList<TopicGroupUsageDto> Groups,

    IReadOnlyList<string> Skills,

    DateTime CreatedAt
);

public sealed record CreateTopicRequest(
    Guid   SemesterId,
    Guid?  MajorId,
    string Title,
    string? Description,
    string Status,               // open/closed/archived
    List<string> MentorEmails
);

// Yêu cầu cập nhật đề tài
public sealed record UpdateTopicRequest(
    Guid?  SemesterId,
    Guid?  MajorId,
    string Title,
    string? Description,
    string Status,               // open/closed/archived
    List<string> MentorEmails
);

public sealed record TopicImportResult(
    int TotalRows,
    int Created,
    int Updated,
    int Skipped,
    IReadOnlyList<string> Errors
);
