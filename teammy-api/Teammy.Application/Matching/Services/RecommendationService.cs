using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Matching.Dtos;
using Teammy.Application.Posts.Services;

namespace Teammy.Application.Matching.Services;

public sealed class RecommendationService(
    IMatchingQueries matching,
    IGroupReadOnlyQueries groups,
    IStudentSemesterReadOnlyQueries studentSemesters,
    IRecruitmentPostService recruitmentPosts) : IRecommendationService
{
    private const int MaxItems = 50;
    private const int CandidateLimit = 20;

    public async Task<IReadOnlyList<RecommendedPostDto>> RecommendPostsAsync(Guid userId, int limit, CancellationToken ct)
    {
        var student = await matching.GetStudentAsync(userId, ct) ?? throw new NotFoundException("Không tìm thấy người dùng.");
        if (student.MajorId is not Guid majorId)
            throw new ConflictException("Vui lòng cập nhật chuyên ngành trong hồ sơ để nhận gợi ý.");
        var semesterId = await studentSemesters.GetCurrentSemesterIdAsync(userId, ct)
            ?? throw new ConflictException("Bạn chưa thuộc học kỳ hiện tại nào.");
        // Sinh viên đã có nhóm thì không cần gợi ý bài tuyển.
        if (await groups.HasActiveMembershipInSemesterAsync(userId, semesterId, ct)) return [];

        var profile = SkillData.ParseProfile(student.Skills, student.SkillLevels);
        var ranked = (await matching.ListOpenPostRequirementsAsync(semesterId, majorId, ct))
            .Select(post => (Post: post, Result: SkillMatcher.Score(
                SkillData.ParseRequirements(post.RequiredSkills, post.RequiredSkillSpecs), profile)))
            .Where(x => x.Result.MeetsRequired)
            .OrderByDescending(x => x.Result.MatchPercent ?? -1)
            .Take(Math.Clamp(limit, 1, MaxItems))
            .ToList();

        var items = new List<RecommendedPostDto>();
        foreach (var (post, result) in ranked)
        {
            try
            {
                items.Add(new RecommendedPostDto(await recruitmentPosts.GetAsync(post.PostId, userId, ct), ToDto(result)));
            }
            catch (NotFoundException)
            {
                // Bài vừa bị xóa hoặc gỡ giữa hai lần truy vấn thì bỏ qua.
            }
        }
        return items;
    }

    public async Task<RecommendedCandidatesDto> RecommendCandidatesAsync(Guid groupId, Guid userId, Guid? postId, CancellationToken ct)
    {
        var group = await groups.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groups.IsLeaderAsync(groupId, userId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm mới xem được gợi ý ứng viên.");
        if (string.Equals(group.Status, "closed", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã đóng.");
        if (group.MajorId is not Guid majorId)
            throw new ConflictException("Nhóm chưa có chuyên ngành.");

        var post = postId is Guid id
            ? await matching.GetPostRequirementAsync(id, ct)
            : await matching.GetOpenPostOfGroupAsync(groupId, ct);
        if (post is null || post.GroupId != groupId)
            throw postId is null
                ? new ConflictException("Nhóm chưa có bài tuyển đang mở để gợi ý ứng viên.")
                : new NotFoundException("Không tìm thấy bài tuyển của nhóm.");

        var requirements = SkillData.ParseRequirements(post.RequiredSkills, post.RequiredSkillSpecs);
        if (requirements.Count == 0)
            throw new ConflictException("Bài tuyển chưa khai báo kỹ năng yêu cầu nên chưa thể gợi ý ứng viên.");

        var items = (await matching.ListUnassignedStudentsAsync(group.SemesterId, majorId, ct))
            .Select(s => (Student: s, Result: SkillMatcher.Score(requirements, SkillData.ParseProfile(s.Skills, s.SkillLevels))))
            .Where(x => x.Result.MeetsRequired)
            .OrderByDescending(x => x.Result.MatchPercent ?? -1)
            .ThenBy(x => x.Student.DisplayName, StringComparer.InvariantCulture)
            .Take(CandidateLimit)
            .Select(x => new RecommendedCandidateDto(x.Student.UserId, x.Student.DisplayName, x.Student.AvatarUrl,
                x.Student.DesiredPositionName, ToDto(x.Result)))
            .ToList();
        return new RecommendedCandidatesDto(post.PostId, items);
    }

    public async Task<IReadOnlyList<RecommendedTopicDto>> RecommendTopicsAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var group = await groups.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groups.IsActiveMemberAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không phải thành viên của nhóm.");
        if (group.TopicId is not null || group.MajorId is not Guid majorId
            || string.Equals(group.Status, "closed", StringComparison.OrdinalIgnoreCase)) return [];

        var profile = CombineBestLevels(await matching.ListActiveMembersAsync(groupId, ct));
        return (await matching.ListOpenTopicsAsync(group.SemesterId, majorId, ct))
            .Select(topic => (Topic: topic, Result: SkillMatcher.Score(
                SkillData.ParseRequirements(topic.Skills, null, SkillScale.TopicMinLevel, SkillScale.TopicWeight), profile)))
            .OrderByDescending(x => x.Result.MatchPercent ?? -1)
            .ThenBy(x => x.Topic.Title, StringComparer.InvariantCulture)
            .Select(x => new RecommendedTopicDto(x.Topic.TopicId, x.Topic.Title, x.Topic.Description, ToDto(x.Result)))
            .ToList();
    }

    public async Task<IReadOnlyList<SkillRequirementDto>> GetPostRequirementsAsync(Guid postId, CancellationToken ct)
    {
        var post = await matching.GetPostRequirementAsync(postId, ct) ?? throw new NotFoundException("Không tìm thấy bài tuyển thành viên.");
        return SkillData.ParseRequirements(post.RequiredSkills, post.RequiredSkillSpecs)
            .Select(r => new SkillRequirementDto(r.Token, r.MinLevel, r.Weight, r.Required))
            .ToList();
    }

    /// <summary>Mỗi kỹ năng lấy cấp cao nhất trong các thành viên; chỉ khi không ai có cấp độ mới là chưa đánh giá.</summary>
    internal static Dictionary<string, int?> CombineBestLevels(IEnumerable<MatchStudent> members)
    {
        var combined = new Dictionary<string, int?>();
        foreach (var member in members)
            foreach (var (token, level) in SkillData.ParseProfile(member.Skills, member.SkillLevels))
                combined[token] = combined.TryGetValue(token, out var existing)
                    ? existing is null ? level : level is null ? existing : Math.Max(existing.Value, level.Value)
                    : level;
        return combined;
    }

    private static SkillMatchDto ToDto(SkillMatchResult result)
        => new(result.MatchPercent, result.MatchedSkills, result.MissingSkills, result.UnratedSkills);
}
