namespace Teammy.Application.Matching;

/// <summary>
/// Tính độ phù hợp kỹ năng. Mỗi kỹ năng được <c>trọng số × min(cấp hiện có / cấp yêu cầu, 1)</c>;
/// tổng điểm quy về thang 0–100.
/// </summary>
public static class SkillMatcher
{
    /// <param name="have">Kỹ năng đang có: mã kỹ năng viết thường → cấp độ (null nếu chưa đánh giá).</param>
    public static SkillMatchResult Score(IReadOnlyList<SkillRequirement> requirements, IReadOnlyDictionary<string, int?> have)
    {
        if (requirements.Count == 0)
            return new SkillMatchResult(null, true, [], [], []);

        double earned = 0;
        double total = 0;
        var meetsRequired = true;
        List<string> matched = [], missing = [], unrated = [];

        foreach (var requirement in requirements)
        {
            total += requirement.Weight;

            if (!have.TryGetValue(requirement.Token, out var level))
            {
                missing.Add(requirement.Token);
                if (requirement.Required) meetsRequired = false;
                continue;
            }

            matched.Add(requirement.Token);
            if (level is null)
            {
                // Hồ sơ cũ chưa có cấp độ: không đủ dữ liệu để chấm nên chỉ tính một phần nếu yêu cầu có cấp tối thiểu.
                if (requirement.MinLevel > SkillScale.MinLevel)
                {
                    unrated.Add(requirement.Token);
                    earned += requirement.Weight * SkillScale.UnratedCredit;
                }
                else earned += requirement.Weight;
                continue;
            }

            earned += requirement.Weight * Math.Min((double)level.Value / requirement.MinLevel, 1);
            if (requirement.Required && level.Value < requirement.MinLevel) meetsRequired = false;
        }

        return new SkillMatchResult((int)Math.Round(100 * earned / total, MidpointRounding.AwayFromZero), meetsRequired, matched, missing, unrated);
    }
}
