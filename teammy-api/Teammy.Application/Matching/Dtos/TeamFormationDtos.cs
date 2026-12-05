namespace Teammy.Application.Matching.Dtos;

public sealed record FormationMemberDto(Guid UserId, string DisplayName, string? AvatarUrl, string? Role, int? RoleFit);

/// <summary>Một nhóm được đề xuất. MatchPercent là null khi chuyên ngành chưa có từ điển kỹ năng để chấm.</summary>
public sealed record FormationGroupDto(
    string SuggestedName,
    Guid MajorId,
    string MajorName,
    Guid LeaderUserId,
    int? MatchPercent,
    IReadOnlyList<FormationMemberDto> Members);

/// <summary>Sinh viên chưa xếp được vào nhóm nào, kèm lý do để điều phối viên xử lý thủ công.</summary>
public sealed record FormationLeftoverDto(Guid UserId, string DisplayName, string? MajorName, string Reason);

public sealed record TeamFormationPreviewDto(
    Guid SemesterId,
    int MinSize,
    int MaxSize,
    IReadOnlyList<FormationGroupDto> Groups,
    IReadOnlyList<FormationLeftoverDto> Leftovers,
    IReadOnlyList<string> Notes);

public sealed record ConfirmFormationGroupRequest(
    string Name,
    Guid LeaderUserId,
    IReadOnlyList<Guid> MemberUserIds,
    IReadOnlyDictionary<Guid, string>? Roles);

public sealed record ConfirmTeamFormationRequest(
    Guid SemesterId,
    IReadOnlyList<ConfirmFormationGroupRequest> Groups,
    string? Reason);

public sealed record ConfirmTeamFormationResultDto(IReadOnlyList<Guid> GroupIds);
