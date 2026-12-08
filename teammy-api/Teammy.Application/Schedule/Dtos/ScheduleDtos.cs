namespace Teammy.Application.Schedule.Dtos;

/// <summary>Kind: review hoặc defense (bảo vệ).</summary>
public sealed record ScheduleMilestoneRequest(string? Name, string? Kind, int SortOrder, string? Description, DateOnly StartDate, DateOnly EndDate);

/// <summary>Buổi bảo vệ chưa công bố giờ gửi Date và để StartUtc, EndUtc trống. LecturerIds chỉ dùng cho review.</summary>
public sealed record ScheduleSessionRequest(Guid GroupId, DateTime? StartUtc, DateTime? EndUtc, string? Room, string? Note,
    IReadOnlyList<Guid>? LecturerIds, DateOnly? Date = null);

public sealed record ScheduleMilestoneDto(
    Guid MilestoneId,
    Guid SemesterId,
    string Name,
    string Kind,
    int SortOrder,
    string? Description,
    DateOnly StartDate,
    DateOnly EndDate,
    int SessionCount);

public sealed record ScheduleLecturerDto(Guid UserId, string DisplayName);

public sealed record ScheduleGroupOptionDto(Guid GroupId, string Name);

/// <summary>Khi IsTimeTbd, StartUtc và EndUtc là ranh giới ngày theo giờ Việt Nam.</summary>
public sealed record ScheduleSessionDto(
    Guid SessionId,
    Guid MilestoneId,
    string MilestoneName,
    string Kind,
    Guid GroupId,
    string GroupName,
    DateTime StartUtc,
    DateTime EndUtc,
    string Room,
    string? Note,
    IReadOnlyList<ScheduleLecturerDto> Lecturers,
    bool IsTimeTbd = false);

/// <summary>Lịch của một học kỳ: toàn bộ mốc và các buổi người xem được thấy.</summary>
public sealed record ScheduleDto(Guid? SemesterId, IReadOnlyList<ScheduleMilestoneDto> Milestones, IReadOnlyList<ScheduleSessionDto> Sessions);

/// <summary>Warnings: cảnh báo không chặn, ví dụ nhóm gặp lại cùng giảng viên trong một mốc review.</summary>
public sealed record ScheduleSessionSavedDto(Guid SessionId, IReadOnlyList<string> Warnings);

public sealed record ScheduleImportResultDto(int Count, IReadOnlyList<string> Warnings);

public sealed record ScheduleMilestoneModel(Guid SemesterId, string Name, string Kind, int SortOrder, string? Description, DateOnly StartDate, DateOnly EndDate);

public sealed record ScheduleSessionModel(Guid MilestoneId, Guid GroupId, DateTime StartUtc, DateTime EndUtc, string Room,
    string? Note, IReadOnlyList<Guid> LecturerIds, bool IsTimeTbd = false);

/// <summary>Một buổi đang có, dùng để kiểm tra trùng giờ.</summary>
public sealed record ScheduleSlotRow(Guid SessionId, Guid MilestoneId, Guid GroupId, DateTime StartUtc, DateTime EndUtc, string Room, IReadOnlyList<Guid> LecturerIds);
