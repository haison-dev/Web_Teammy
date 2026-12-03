using Teammy.Application.Mentors.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IMentorQueries
{
    /// <summary>Mọi mentor đang hoạt động, kèm đề tài và số nhóm đang hướng dẫn trong học kỳ.</summary>
    Task<IReadOnlyList<MentorDirectoryRow>> ListDirectoryAsync(Guid semesterId, CancellationToken ct);
    Task<IReadOnlyList<MentorWorkloadDto>> ListAtCapacityAsync(Guid semesterId, int maxGroups, CancellationToken ct);

    Task<bool> IsActiveMentorAsync(Guid mentorId, CancellationToken ct);

    /// <summary>Số nhóm chưa đóng mentor đang hướng dẫn trong học kỳ, bỏ qua nhóm excludeGroupId nếu có.</summary>
    Task<int> CountGroupsInSemesterAsync(Guid mentorId, Guid semesterId, Guid? excludeGroupId, CancellationToken ct);
}
