namespace Teammy.Application.Matching;

/// <summary>Thang cấp độ và trọng số của kỹ năng.</summary>
public static class SkillScale
{
    /// <summary>1 biết cơ bản, 2 làm được khi có hướng dẫn, 3 tự làm được, 4 có thể hướng dẫn người khác.</summary>
    public const int MinLevel = 1;
    public const int MaxLevel = 4;
    public const int MinWeight = 1;
    public const int MaxWeight = 3;

    /// <summary>Yêu cầu của bài tuyển cũ chưa khai báo cấp độ: chỉ cần có kỹ năng.</summary>
    public const int LegacyMinLevel = 1;
    public const int LegacyWeight = 1;

    /// <summary>Kỹ năng của đề tài chưa khai báo cấp độ.</summary>
    public const int TopicMinLevel = 2;
    public const int TopicWeight = 2;

    /// <summary>Phần điểm được tính khi người có kỹ năng nhưng chưa tự đánh giá cấp độ.</summary>
    public const double UnratedCredit = 0.5;
}

/// <summary>Một kỹ năng trong yêu cầu của bài tuyển hoặc đề tài.</summary>
public sealed record SkillRequirement(string Token, int MinLevel, int Weight, bool Required);

/// <summary>Kết quả so một bộ kỹ năng với bộ yêu cầu.</summary>
/// <param name="MatchPercent">0–100; null khi yêu cầu không có kỹ năng nào để chấm.</param>
/// <param name="MeetsRequired">False khi thiếu một kỹ năng bắt buộc hoặc cấp độ thấp hơn mức tối thiểu.</param>
/// <param name="UnratedSkills">Kỹ năng người có nhưng chưa có cấp độ nên chưa chấm được đủ điểm.</param>
public sealed record SkillMatchResult(
    int? MatchPercent,
    bool MeetsRequired,
    IReadOnlyList<string> MatchedSkills,
    IReadOnlyList<string> MissingSkills,
    IReadOnlyList<string> UnratedSkills);
