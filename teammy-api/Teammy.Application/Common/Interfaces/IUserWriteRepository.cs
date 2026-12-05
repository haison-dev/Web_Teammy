using Teammy.Application.Users.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IUserWriteRepository
{
    Task<bool> EmailExistsAnyAsync(string email, CancellationToken ct);
    Task<bool> StudentCodeExistsAnyAsync(string studentCode, CancellationToken ct);
    Task<Guid> CreateUserAsync(string email, string displayName,
                               string? studentCode, string? gender,
                               Guid? majorId,
                               double? gpa,
                               Guid? desiredPositionId,
                               TemporaryCredentialWrite credential,
                               CancellationToken ct);

    Task AssignRoleAsync(Guid userId, Guid roleId, CancellationToken ct);
    /// <summary>Ghi thông tin chung của người dùng và hồ sơ giảng viên (tạo mới nếu chưa có).</summary>
    Task UpsertStaffProfileAsync(Guid userId, StaffProfileWrite data, CancellationToken ct);
    Task UpdateUserAsync(
        Guid userId,
        string? email,
        string displayName,
        string? studentCode,
        string? gender,
        Guid? majorId,
        double? gpa,
        bool isActive,
        string? portfolioUrl,
        CancellationToken ct);

    Task DeleteUserAsync(Guid userId, CancellationToken ct);
    Task SetSingleRoleAsync(Guid userId, Guid roleId, CancellationToken ct);

    Task UpdateProfileAsync(
        Guid userId,
        string displayName,
        string? phone,
        string? studentCode,
        string? gender,
        Guid? majorId,
        string? skillsJson,
        string? skillLevelsJson,
        bool skillsCompleted,
        string? portfolioUrl,
        CancellationToken ct);

    Task UpdateDesiredPositionAsync(Guid userId, Guid? desiredPositionId, CancellationToken ct);

}

public sealed record TemporaryCredentialWrite(string PasswordHash, DateTime ExpiresAt);
