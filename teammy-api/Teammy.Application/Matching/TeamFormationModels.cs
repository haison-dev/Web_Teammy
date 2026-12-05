namespace Teammy.Application.Matching;

/// <summary>Sinh viên còn lẻ đưa vào thuật toán gom nhóm.</summary>
/// <param name="Skills">Mã kỹ năng viết thường → cấp độ (null nếu chưa đánh giá).</param>
public sealed record FormationStudent(
    Guid UserId,
    string DisplayName,
    IReadOnlyDictionary<string, int?> Skills,
    string? DesiredPositionName);

/// <summary>Quy tắc gom nhóm của một chuyên ngành.</summary>
/// <param name="RequiredRoles">Vai trò mỗi nhóm phải có người đảm nhận (vd. frontend, backend). Rỗng nếu chuyên ngành không yêu cầu.</param>
/// <param name="RoleTokens">Vai trò → các mã kỹ năng thuộc vai trò đó, lấy từ từ điển kỹ năng.</param>
public sealed record FormationRules(
    int MinSize,
    int MaxSize,
    IReadOnlyList<string> RequiredRoles,
    IReadOnlyDictionary<string, IReadOnlySet<string>> RoleTokens);

public sealed record FormationMember(Guid UserId, string DisplayName, string? Role, int? RoleFit);

public sealed record FormationGroup(IReadOnlyList<FormationMember> Members, Guid LeaderUserId, int? MatchPercent);

public sealed record FormationLeftover(Guid UserId, string DisplayName, string Reason);

public sealed record FormationPlan(IReadOnlyList<FormationGroup> Groups, IReadOnlyList<FormationLeftover> Leftovers);
