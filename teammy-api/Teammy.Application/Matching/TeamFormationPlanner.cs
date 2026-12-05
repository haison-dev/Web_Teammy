namespace Teammy.Application.Matching;

/// <summary>
/// Đề xuất cách chia sinh viên còn lẻ thành các nhóm đủ sĩ số và đủ vai trò.
/// Ưu tiên tạo được nhiều nhóm hợp lệ nhất; điểm phù hợp chỉ dùng để chọn người giữa các phương án hợp lệ.
/// </summary>
public static class TeamFormationPlanner
{
    /// <summary>Điểm vai trò tối thiểu để được coi là có thể đảm nhận vai trò đó.</summary>
    public const int CapableThreshold = 25;

    // Mỗi kỹ năng thuộc vai trò được tính theo cấp độ; chưa đánh giá cấp thì tính như cấp 2.
    private const int UnratedLevel = 2;
    private const double PointsPerLevel = 12.5;
    private const int PositionBonus = 25;
    // Vai trò đã có người trong nhóm thì giá trị của người thứ hai thấp hơn.
    private const double CoveredRoleFactor = 0.6;
    private const int MaxSwapPasses = 3;

    public static FormationPlan Plan(IReadOnlyList<FormationStudent> students, FormationRules rules)
    {
        var roles = rules.RoleTokens.Keys.Union(rules.RequiredRoles).ToList();
        var fit = students.ToDictionary(s => s.UserId, s => roles.ToDictionary(r => r, r => RoleFit(s, r, rules)));
        var byId = students.ToDictionary(s => s.UserId);

        var groupCount = 0;
        List<List<Guid>>? anchors = null;
        for (var g = students.Count / rules.MinSize; g >= 1; g--)
        {
            anchors = BuildAnchors(students, rules, fit, g);
            if (anchors is not null) { groupCount = g; break; }
        }

        if (anchors is null)
            return new FormationPlan([], students.Select(s => new FormationLeftover(s.UserId, s.DisplayName,
                NoGroupReason(students, rules, fit))).ToList());

        var placed = Math.Min(students.Count, groupCount * rules.MaxSize);
        var sizes = Enumerable.Range(0, groupCount).Select(i => placed / groupCount + (i < placed % groupCount ? 1 : 0)).ToArray();

        var anchorRoles = new Dictionary<Guid, string>();
        var ordered = OrderByScarcity(students, rules, fit);
        for (var i = 0; i < groupCount; i++)
            for (var r = 0; r < ordered.Count; r++)
                anchorRoles[anchors[i][r]] = ordered[r];

        var usedIds = anchors.SelectMany(a => a).ToHashSet();
        var slots = placed - usedIds.Count;
        var remaining = students.Where(s => !usedIds.Contains(s.UserId))
            .OrderByDescending(s => BestFit(fit[s.UserId]))
            .ThenBy(s => s.DisplayName, StringComparer.InvariantCulture)
            .ToList();

        // Đã lập tối đa số nhóm theo sĩ số tối thiểu thì phần dư là do vượt sĩ số tối đa; ít hơn thì do thiếu người đảm nhận vai trò.
        var leftoverReason = groupCount == students.Count / rules.MinSize
            ? $"Các nhóm đã đạt sĩ số tối đa {rules.MaxSize}. Cần lập thêm nhóm hoặc xếp thủ công."
            : $"Không còn người đảm nhận vai trò {string.Join(", ", rules.RequiredRoles)} để lập thêm nhóm.";
        var leftovers = remaining.Skip(slots).Select(s => new FormationLeftover(s.UserId, s.DisplayName, leftoverReason)).ToList();

        var groups = new List<List<(Guid Id, string? Role)>>();
        for (var i = 0; i < groupCount; i++)
            groups.Add(anchors[i].Select(id => (id, (string?)anchorRoles[id])).ToList());

        foreach (var student in remaining.Take(slots))
        {
            var best = -1;
            double bestGain = double.MinValue;
            for (var i = 0; i < groupCount; i++)
            {
                if (groups[i].Count >= sizes[i]) continue;
                var gain = Gain(student.UserId, groups[i], fit, roles);
                if (gain > bestGain || (gain == bestGain && groups[i].Count < groups[best].Count))
                {
                    best = i;
                    bestGain = gain;
                }
            }
            groups[best].Add((student.UserId, BestRole(student.UserId, groups[best], fit, roles)));
        }

        ImproveBySwapping(groups, anchorRoles, fit, roles);

        var result = groups.Select(list => ToGroup(list, byId, fit, roles.Count > 0)).ToList();
        return new FormationPlan(result, leftovers);
    }

    /// <summary>Điểm 0–100 cho thấy sinh viên đáp ứng một vai trò đến đâu.</summary>
    public static int RoleFit(FormationStudent student, string role, FormationRules rules)
    {
        double points = 0;
        if (rules.RoleTokens.TryGetValue(role, out var tokens))
            points = student.Skills.Where(s => tokens.Contains(s.Key)).Sum(s => (s.Value ?? UnratedLevel) * PointsPerLevel);
        if (InferRoles(student.DesiredPositionName).Contains(role)) points += PositionBonus;
        return (int)Math.Min(100, Math.Round(points));
    }

    /// <summary>Vai trò suy ra từ tên vị trí mong muốn, ví dụ "Frontend Developer" → frontend.</summary>
    public static IReadOnlyList<string> InferRoles(string? positionName)
    {
        if (string.IsNullOrWhiteSpace(positionName)) return [];
        var name = positionName.ToLowerInvariant();
        var found = new List<string>();
        if (name.Contains("full-stack") || name.Contains("full stack") || name.Contains("fullstack"))
            return ["frontend", "backend"];
        if (name.Contains("frontend") || name.Contains("front-end")) found.Add("frontend");
        if (name.Contains("backend") || name.Contains("back-end")) found.Add("backend");
        if (name.Contains("mobile")) found.Add("mobile");
        if (name.Contains("devops")) found.Add("devops");
        if (name.Contains("qa") || name.Contains("tester")) found.Add("qa");
        return found;
    }

    private static int BestFit(Dictionary<string, int> fit) => fit.Count == 0 ? 0 : fit.Values.Max();

    // Vai trò khan hiếm nhất được chọn trước để không bị người linh hoạt chiếm mất.
    private static List<string> OrderByScarcity(IReadOnlyList<FormationStudent> students, FormationRules rules,
        Dictionary<Guid, Dictionary<string, int>> fit)
        => rules.RequiredRoles.OrderBy(r => students.Count(s => fit[s.UserId][r] >= CapableThreshold)).ToList();

    private static List<List<Guid>>? BuildAnchors(IReadOnlyList<FormationStudent> students, FormationRules rules,
        Dictionary<Guid, Dictionary<string, int>> fit, int groupCount)
    {
        var anchors = Enumerable.Range(0, groupCount).Select(_ => new List<Guid>()).ToList();
        var ordered = OrderByScarcity(students, rules, fit);
        var used = new HashSet<Guid>();

        for (var r = 0; r < ordered.Count; r++)
        {
            var role = ordered[r];
            var others = ordered.Where(o => o != role).ToList();
            var picked = students
                .Where(s => !used.Contains(s.UserId) && fit[s.UserId][role] >= CapableThreshold)
                // Người đảm nhận được nhiều vai trò được giữ lại cho vai trò khác khi điểm ngang nhau.
                .OrderByDescending(s => fit[s.UserId][role] - 0.5 * (others.Count == 0 ? 0 : others.Max(o => fit[s.UserId][o])))
                .ThenBy(s => s.DisplayName, StringComparer.InvariantCulture)
                .Take(groupCount)
                .ToList();
            if (picked.Count < groupCount) return null;

            // Xếp zigzag để nhóm không dồn toàn người giỏi vào một chỗ.
            if (r % 2 == 1) picked.Reverse();
            for (var i = 0; i < groupCount; i++)
            {
                anchors[i].Add(picked[i].UserId);
                used.Add(picked[i].UserId);
            }
        }
        return anchors;
    }

    private static string NoGroupReason(IReadOnlyList<FormationStudent> students, FormationRules rules,
        Dictionary<Guid, Dictionary<string, int>> fit)
    {
        if (students.Count < rules.MinSize)
            return $"Chỉ còn {students.Count} sinh viên, chưa đủ sĩ số tối thiểu {rules.MinSize} để lập nhóm.";
        var missing = rules.RequiredRoles.Where(r => !students.Any(s => fit[s.UserId][r] >= CapableThreshold)).ToList();
        return missing.Count > 0
            ? $"Thiếu người đảm nhận vai trò {string.Join(", ", missing)}."
            : $"Không đủ người đảm nhận các vai trò {string.Join(", ", rules.RequiredRoles)} để lập nhóm.";
    }

    private static double Gain(Guid userId, List<(Guid Id, string? Role)> group, Dictionary<Guid, Dictionary<string, int>> fit,
        IReadOnlyList<string> roles)
    {
        if (roles.Count == 0) return 0;
        var covered = group.Select(m => m.Role).Where(r => r is not null).ToHashSet();
        return roles.Max(r => fit[userId][r] * (covered.Contains(r) ? CoveredRoleFactor : 1.0));
    }

    private static string? BestRole(Guid userId, List<(Guid Id, string? Role)> group, Dictionary<Guid, Dictionary<string, int>> fit,
        IReadOnlyList<string> roles)
    {
        if (roles.Count == 0) return null;
        var covered = group.Select(m => m.Role).Where(r => r is not null).ToHashSet();
        return roles.OrderByDescending(r => fit[userId][r] * (covered.Contains(r) ? CoveredRoleFactor : 1.0)).First();
    }

    // Đổi chỗ hai người ngoài nhóm lõi giữa hai nhóm khi tổng giá trị vai trò tăng lên.
    private static void ImproveBySwapping(List<List<(Guid Id, string? Role)>> groups, Dictionary<Guid, string> anchorRoles,
        Dictionary<Guid, Dictionary<string, int>> fit, IReadOnlyList<string> roles)
    {
        if (roles.Count == 0) return;
        for (var pass = 0; pass < MaxSwapPasses; pass++)
        {
            var improved = false;
            for (var g1 = 0; g1 < groups.Count; g1++)
                for (var g2 = g1 + 1; g2 < groups.Count; g2++)
                    for (var i = 0; i < groups[g1].Count; i++)
                        for (var j = 0; j < groups[g2].Count; j++)
                        {
                            var a = groups[g1][i];
                            var b = groups[g2][j];
                            if (anchorRoles.ContainsKey(a.Id) || anchorRoles.ContainsKey(b.Id)) continue;

                            var restA = groups[g1].Where((_, k) => k != i).ToList();
                            var restB = groups[g2].Where((_, k) => k != j).ToList();
                            var before = Gain(a.Id, restA, fit, roles) + Gain(b.Id, restB, fit, roles);
                            var after = Gain(b.Id, restA, fit, roles) + Gain(a.Id, restB, fit, roles);
                            if (after <= before + 0.0001) continue;

                            groups[g1][i] = (b.Id, BestRole(b.Id, restA, fit, roles));
                            groups[g2][j] = (a.Id, BestRole(a.Id, restB, fit, roles));
                            improved = true;
                        }
            if (!improved) break;
        }
    }

    private static FormationGroup ToGroup(List<(Guid Id, string? Role)> list, Dictionary<Guid, FormationStudent> byId,
        Dictionary<Guid, Dictionary<string, int>> fit, bool hasRoles)
    {
        var members = list.Select(m => new FormationMember(
            m.Id, byId[m.Id].DisplayName, m.Role, hasRoles && m.Role is not null ? fit[m.Id][m.Role] : null)).ToList();
        var leader = members.OrderByDescending(m => m.RoleFit ?? 0).ThenBy(m => m.DisplayName, StringComparer.InvariantCulture).First();
        int? percent = hasRoles ? (int)Math.Round(members.Average(m => m.RoleFit ?? 0)) : null;
        return new FormationGroup(members, leader.UserId, percent);
    }
}
