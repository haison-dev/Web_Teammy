using Teammy.Application.Users.Dtos;

namespace Teammy.Application.Users.Services;

public interface IAdminUserService
{
    Task<IReadOnlyList<AdminUserListItemDto>> ListAsync(CancellationToken ct);
    Task<AdminUserDetailDto> GetAsync(Guid userId, CancellationToken ct);
    Task<AdminUserDetailDto> CreateAsync(AdminCreateUserRequest request, CancellationToken ct);
    Task UpdateAsync(Guid userId, AdminUpdateUserRequest request, CancellationToken ct);
    Task DeleteAsync(Guid userId, CancellationToken ct);
    Task<IReadOnlyList<string>> ListRolesAsync(CancellationToken ct);
    Task<IReadOnlyList<AdminMajorStatsDto>> GetMajorStatsAsync(Guid? semesterId, CancellationToken ct);
}
