using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Matching.Dtos;
using Teammy.Application.Semesters.Dtos;

namespace Teammy.Application.Matching.Services;

public sealed class TeamFormationService(
    IMatchingQueries matching,
    IGroupReadOnlyQueries groups,
    ISemesterReadOnlyQueries semesters,
    IMajorReadOnlyQueries majors,
    ISkillDictionaryReadOnlyQueries skillDictionary,
    IGroupRepository groupRepository,
    IRecruitmentPostRepository posts,
    IInvitationRepository invitations,
    IInvitationNotifier invitationNotifier,
    IActivityLogService activityLog,
    IUnitOfWork unitOfWork) : ITeamFormationService
{
    private const int MaxGroupNameLength = 200;
    private static readonly string[] FrontendBackend = ["frontend", "backend"];

    private static readonly Dictionary<string, string> RoleNames = new()
    {
        ["frontend"] = "Frontend", ["backend"] = "Backend", ["mobile"] = "Mobile", ["devops"] = "DevOps", ["qa"] = "QA",
    };

    public async Task<TeamFormationPreviewDto> PreviewAsync(Guid semesterId, CancellationToken ct)
    {
        var policy = await EnsureFormationOpenAsync(semesterId, ct);
        var students = await matching.ListUnassignedStudentsAsync(semesterId, null, ct);
        var majorNames = (await majors.ListAsync(ct)).ToDictionary(m => m.MajorId, m => m.MajorName);

        var planned = new List<FormationGroupDto>();
        var leftovers = new List<FormationLeftoverDto>();
        var notes = new List<string>();
        var usedNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var withoutMajor in students.Where(s => s.MajorId is null))
            leftovers.Add(new FormationLeftoverDto(withoutMajor.UserId, withoutMajor.DisplayName, null,
                "Chưa có chuyên ngành trong hồ sơ."));

        foreach (var byMajor in students.Where(s => s.MajorId is not null).GroupBy(s => s.MajorId!.Value)
                     .OrderBy(g => majorNames.GetValueOrDefault(g.Key), StringComparer.InvariantCulture))
        {
            var majorName = majorNames.GetValueOrDefault(byMajor.Key) ?? "Chưa rõ";
            var rules = await BuildRulesAsync(majorName, policy, ct);
            if (rules.RoleTokens.Count == 0)
                notes.Add($"Chuyên ngành {majorName} chưa có từ điển kỹ năng nên chỉ chia theo sĩ số, không chấm điểm phù hợp.");

            var byId = byMajor.ToDictionary(s => s.UserId);
            var plan = TeamFormationPlanner.Plan(
                byMajor.Select(s => new FormationStudent(s.UserId, s.DisplayName,
                    SkillData.ParseProfile(s.Skills, s.SkillLevels), s.DesiredPositionName)).ToList(),
                rules);

            foreach (var group in plan.Groups)
                planned.Add(new FormationGroupDto(
                    await NextNameAsync(semesterId, majorName, usedNames, ct), byMajor.Key, majorName,
                    group.LeaderUserId, group.MatchPercent,
                    group.Members.Select(m => new FormationMemberDto(m.UserId, m.DisplayName, byId[m.UserId].AvatarUrl, m.Role, m.RoleFit)).ToList()));
            leftovers.AddRange(plan.Leftovers.Select(l => new FormationLeftoverDto(l.UserId, l.DisplayName, majorName, l.Reason)));
        }

        return new TeamFormationPreviewDto(semesterId, policy.DesiredGroupSizeMin, policy.DesiredGroupSizeMax, planned, leftovers, notes);
    }

    public async Task<ConfirmTeamFormationResultDto> ConfirmAsync(Guid actorUserId, ConfirmTeamFormationRequest request, CancellationToken ct)
    {
        var policy = await EnsureFormationOpenAsync(request.SemesterId, ct);
        if (request.Groups is not { Count: > 0 })
            throw new BadRequestException("Vui lòng chọn ít nhất một nhóm để tạo.");

        var pool = (await matching.ListUnassignedStudentsAsync(request.SemesterId, null, ct)).ToDictionary(s => s.UserId);
        ValidateGroups(request.Groups, pool, policy);
        foreach (var name in request.Groups.Select(g => g.Name.Trim()))
            if (await groups.GroupNameExistsAsync(request.SemesterId, name, null, ct))
                throw new ConflictException($"Tên nhóm '{name}' đã tồn tại trong học kỳ này.");

        var reason = string.IsNullOrWhiteSpace(request.Reason) ? "Gom nhóm theo gợi ý kỹ năng." : request.Reason.Trim();
        var created = await unitOfWork.ExecuteAsync(async () =>
        {
            var result = new List<(Guid GroupId, ConfirmFormationGroupRequest Request, List<(Guid UserId, Guid InvitationId, Guid GroupId)> Revoked)>();
            foreach (var group in request.Groups)
            {
                var revoked = new List<(Guid UserId, Guid InvitationId, Guid GroupId)>();
                // Khóa từng sinh viên rồi kiểm tra lại: người này có thể vừa vào nhóm khác trong lúc điều phối viên xem phương án.
                foreach (var userId in group.MemberUserIds)
                {
                    if (!await groupRepository.LockMembershipUserAsync(userId, ct))
                        throw new NotFoundException("Không tìm thấy sinh viên.");
                    if (await groups.HasActiveMembershipInSemesterAsync(userId, request.SemesterId, ct))
                        throw new ConflictException($"Sinh viên {pool[userId].DisplayName} vừa được xếp vào nhóm khác. Vui lòng tải lại phương án.");
                }

                var majorId = pool[group.LeaderUserId].MajorId;
                var groupId = await groupRepository.CreateGroupAsync(
                    request.SemesterId, null, majorId, group.Name.Trim(), null, policy.DesiredGroupSizeMax, null, ct);
                await groupRepository.AddMembershipAsync(groupId, group.LeaderUserId, request.SemesterId, "leader", ct);
                foreach (var userId in group.MemberUserIds.Where(id => id != group.LeaderUserId))
                    await groupRepository.AddMembershipAsync(groupId, userId, request.SemesterId, "member", ct);

                foreach (var userId in group.MemberUserIds)
                {
                    if (group.Roles?.GetValueOrDefault(userId) is { } role && RoleNames.TryGetValue(role, out var roleName))
                        await groupRepository.ReplaceMemberRolesAsync(groupId, userId, actorUserId, [roleName], ct);
                    await posts.DeleteProfilePostsForUserAsync(userId, request.SemesterId, ct);
                    await posts.RejectPendingApplicationsForUserInGroupAsync(groupId, userId, ct);
                    await posts.WithdrawPendingApplicationsForUserInSemesterAsync(userId, request.SemesterId, ct);
                    foreach (var (invitationId, invitedGroupId) in await invitations.RevokePendingForUserInSemesterAsync(userId, request.SemesterId, null, ct))
                        revoked.Add((userId, invitationId, invitedGroupId));
                }
                result.Add((groupId, group, revoked));
            }
            return result;
        }, ct);

        // Thông báo sau khi transaction hoàn tất.
        foreach (var (groupId, group, revoked) in created)
        {
            foreach (var (userId, invitationId, invitedGroupId) in revoked)
            {
                await invitationNotifier.NotifyInvitationStatusAsync(userId, invitationId, "revoked", ct);
                await invitationNotifier.NotifyGroupPendingAsync(invitedGroupId, ct);
            }
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorUserId, "group", "GROUP_FORMED")
            {
                GroupId = groupId,
                EntityId = groupId,
                Message = $"Điều phối viên đã xếp bạn vào nhóm {group.Name.Trim()} theo gợi ý kỹ năng.",
                Metadata = new { reason, memberIds = group.MemberUserIds, leaderUserId = group.LeaderUserId },
                NotifyGroup = true
            }, ct);
        }
        return new ConfirmTeamFormationResultDto(created.Select(c => c.GroupId).ToList());
    }

    /// <summary>Chỉ gom nhóm từ giai đoạn gợi ý nhóm đến hết học kỳ.</summary>
    private async Task<SemesterPolicyDto> EnsureFormationOpenAsync(Guid semesterId, CancellationToken ct)
    {
        var semester = await groups.GetSemesterAsync(semesterId, ct) ?? throw new NotFoundException("Không tìm thấy học kỳ.");
        var policy = await semesters.GetPolicyAsync(semesterId, ct)
            ?? throw new ConflictException("Học kỳ chưa có chính sách lập nhóm.");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (today < policy.TeamSuggestStart)
            throw new ConflictException($"Chưa đến giai đoạn gợi ý nhóm (từ {policy.TeamSuggestStart:dd/MM/yyyy}).");
        if (semester.EndDate is DateOnly end && today > end)
            throw new ConflictException("Học kỳ đã kết thúc.");
        return policy;
    }

    private async Task<FormationRules> BuildRulesAsync(string majorName, SemesterPolicyDto policy, CancellationToken ct)
    {
        var roleTokens = (await skillDictionary.ListAsync(null, majorName, ct))
            .GroupBy(s => s.Role.Trim().ToLowerInvariant())
            .ToDictionary(g => g.Key, g => (IReadOnlySet<string>)g.Select(s => SkillData.NormalizeToken(s.Token)).ToHashSet());
        // Chỉ chuyên ngành có cả hai vai trò Frontend và Backend mới yêu cầu mỗi nhóm có đủ hai vai trò này.
        var required = FrontendBackend.All(roleTokens.ContainsKey) ? FrontendBackend : [];
        return new FormationRules(policy.DesiredGroupSizeMin, policy.DesiredGroupSizeMax, required, roleTokens);
    }

    private static void ValidateGroups(IReadOnlyList<ConfirmFormationGroupRequest> requested,
        IReadOnlyDictionary<Guid, MatchStudent> pool, SemesterPolicyDto policy)
    {
        var seenMembers = new HashSet<Guid>();
        var seenNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var group in requested)
        {
            if (string.IsNullOrWhiteSpace(group.Name))
                throw new BadRequestException("Vui lòng nhập tên cho mọi nhóm.");
            if (group.Name.Trim().Length > MaxGroupNameLength)
                throw new BadRequestException($"Tên nhóm tối đa {MaxGroupNameLength} ký tự.");
            if (!seenNames.Add(group.Name.Trim()))
                throw new BadRequestException($"Tên nhóm '{group.Name.Trim()}' bị trùng trong danh sách.");
            var members = group.MemberUserIds ?? [];
            if (members.Count < policy.DesiredGroupSizeMin || members.Count > policy.DesiredGroupSizeMax)
                throw new BadRequestException($"Nhóm '{group.Name.Trim()}' phải có từ {policy.DesiredGroupSizeMin} đến {policy.DesiredGroupSizeMax} thành viên.");
            if (!members.Contains(group.LeaderUserId))
                throw new BadRequestException($"Trưởng nhóm của '{group.Name.Trim()}' phải là một thành viên của nhóm.");
            foreach (var userId in members)
            {
                if (!seenMembers.Add(userId))
                    throw new BadRequestException("Một sinh viên không được xuất hiện ở hai nhóm.");
                if (!pool.ContainsKey(userId))
                    throw new ConflictException("Có sinh viên không còn trong danh sách chưa có nhóm. Vui lòng tải lại phương án.");
            }
            if (members.Select(id => pool[id].MajorId).Distinct().Count() != 1 || pool[members[0]].MajorId is null)
                throw new BadRequestException($"Thành viên của nhóm '{group.Name.Trim()}' phải cùng chuyên ngành.");
        }
    }

    // Tên gợi ý dạng "SE-01"; bỏ qua số đã dùng ở nhóm hiện có hoặc phương án khác.
    private async Task<string> NextNameAsync(Guid semesterId, string majorName, HashSet<string> used, CancellationToken ct)
    {
        var prefix = string.Concat(majorName.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(w => char.ToUpperInvariant(w[0])));
        for (var n = 1; ; n++)
        {
            var name = $"{prefix}-{n:00}";
            if (used.Contains(name) || await groups.GroupNameExistsAsync(semesterId, name, null, ct)) continue;
            used.Add(name);
            return name;
        }
    }
}
