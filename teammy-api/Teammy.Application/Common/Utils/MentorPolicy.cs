namespace Teammy.Application.Common.Utils;

/// <summary>Quy định về số nhóm một mentor được hướng dẫn.</summary>
public static class MentorPolicy
{
    /// <summary>Mỗi học kỳ một mentor hướng dẫn tối đa chừng này nhóm (không tính nhóm đã đóng).</summary>
    public const int DefaultMaxGroupsPerSemester = 3;
}
