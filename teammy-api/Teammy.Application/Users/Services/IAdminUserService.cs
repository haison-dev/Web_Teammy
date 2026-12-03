using Teammy.Application.Auth.Dtos;
using Teammy.Application.Users.Dtos;

namespace Teammy.Application.Users.Services;

public interface IAdminUserService
{
    Task<IReadOnlyList<AdminUserListItemDto>> ListAsync(CancellationToken ct);
    Task<AdminUserDetailDto> GetAsync(Guid userId, CancellationToken ct);
    Task<(AdminUserDetailDto User, CredentialDownload Password)> CreateAsync(AdminCreateUserRequest request, Guid actorId, CancellationToken ct);
    Task UpdateAsync(Guid userId, AdminUpdateUserRequest request, Guid actorId, CancellationToken ct);
    Task DeleteAsync(Guid userId, Guid actorId, CancellationToken ct);
    Task<IReadOnlyList<string>> ListRolesAsync(CancellationToken ct);
    Task<IReadOnlyList<AdminMajorStatsDto>> GetMajorStatsAsync(Guid? semesterId, CancellationToken ct);
}
