namespace Teammy.Infrastructure.Persistence.Models;

/// <summary>Hồ sơ giảng viên / cán bộ (mentor, điều phối viên, quản trị viên), tách khỏi các trường dành cho sinh viên.</summary>
public partial class StaffProfile
{
    public Guid UserId { get; set; }

    /// <summary>Học hàm, học vị viết tắt: ThS., TS., PGS.TS., GS.TS.</summary>
    public string? AcademicTitle { get; set; }

    /// <summary>Khoa hoặc bộ môn công tác.</summary>
    public string? Department { get; set; }

    /// <summary>Lĩnh vực chuyên môn, mảng JSON các chuỗi.</summary>
    public string? ResearchAreas { get; set; }

    public string? Bio { get; set; }

    /// <summary>Lịch tiếp sinh viên, ví dụ "Thứ 3, 14h–16h, phòng A2.05".</summary>
    public string? OfficeHours { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual User User { get; set; } = null!;
}

public partial class User
{
    public virtual StaffProfile? StaffProfile { get; set; }
}
