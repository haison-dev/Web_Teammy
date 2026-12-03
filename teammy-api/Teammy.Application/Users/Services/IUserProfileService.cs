using Teammy.Application.Users.Dtos;

namespace Teammy.Application.Users.Services;

public interface IUserProfileService
{
    Task<IReadOnlyList<UserSearchDto>> SearchInvitableAsync(Guid currentUserId, string? email, Guid? groupId, Guid? semesterId, Guid? majorId, int? limit, bool onlyFree, CancellationToken ct);
    Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken ct);
    Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateUserProfileRequest request, CancellationToken ct);
    /// <summary>Cập nhật hồ sơ giảng viên / cán bộ; sinh viên không dùng được.</summary>
    Task<UserProfileDto> UpdateStaffProfileAsync(Guid userId, UpdateStaffProfileRequest request, CancellationToken ct);
}
