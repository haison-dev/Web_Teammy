using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence.Models;
using Teammy.Application.Users.Dtos;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class UserWriteRepository : IUserWriteRepository
{
    private readonly AppDbContext _db;

    public UserWriteRepository(AppDbContext db)
    {
        _db = db;
    }

    public Task<bool> EmailExistsAnyAsync(string email, CancellationToken ct)
        => _db.Users.AsNoTracking().AnyAsync(u => u.Email.ToLower() == email.ToLower(), ct);
    public Task<bool> DisplayNameExistsAnyAsync(string displayName, CancellationToken ct)
          => _db.Users.AsNoTracking().AnyAsync(u => u.DisplayName.ToLower() == displayName.ToLower(), ct);

    public Task<bool> StudentCodeExistsAnyAsync(string studentCode, CancellationToken ct)
    {
        var code = studentCode.Trim();
        return _db.Users.AnyAsync(u => u.StudentCode == code, ct);
    }

    private static string? NormalizeStudentCode(string? value)
    {
        var code = value?.Trim();
        if (code?.Length > 30)
            throw new BadRequestException("Mã sinh viên tối đa 30 ký tự.");
        return string.IsNullOrEmpty(code) ? null : code;
    }

    public async Task<Guid> CreateUserAsync(
        string email,
        string displayName,
        string? studentCode,
        string? gender,
        Guid? majorId,
        double? gpa,
        Guid? desiredPositionId,
        TemporaryCredentialWrite credential,
        CancellationToken ct)
    {
        var entity = new User
        {
            UserId = Guid.NewGuid(),
            Email = email,
            PasswordHash = credential.PasswordHash,
            MustChangePassword = true,
            TempPasswordExpiresAt = credential.ExpiresAt,
            EmailVerified = true,
            DisplayName = displayName,
            AvatarUrl = null,
            Phone = null,
            StudentCode = NormalizeStudentCode(studentCode),
            Gender = gender,
            MajorId = majorId,
            Gpa = gpa,
            DesiredPositionId = desiredPositionId,
            PortfolioUrl = null,
            Skills = null,
            SkillsCompleted = false,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.Users.Add(entity);
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (StudentCodeConflictException)
        {
            _db.Entry(entity).State = EntityState.Detached;
            throw;
        }
        return entity.UserId;
    }

    public async Task AssignRoleAsync(Guid userId, Guid roleId, CancellationToken ct)
    {
        var exists = await _db.UserRoles
            .AnyAsync(x => x.UserId == userId && x.RoleId == roleId, ct);
        if (exists) return;

        var linking = new UserRole
        {
            UserRoleId = Guid.NewGuid(),
            UserId = userId,
            RoleId = roleId,
        };
        _db.UserRoles.Add(linking);
        await _db.SaveChangesAsync(ct);
    }

    public async Task UpdateUserAsync(
        Guid userId,
        string? email,
        string displayName,
        string? studentCode,
        string? gender,
        Guid? majorId,
        double? gpa,
        bool isActive,
        string? portfolioUrl,
        CancellationToken ct)
    {
        var entity = await _db.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
        if (entity is null)
            throw new NotFoundException("Không tìm thấy người dùng.");

        if (!string.IsNullOrWhiteSpace(email))
            entity.Email = email;
        entity.DisplayName = displayName;
        entity.StudentCode = NormalizeStudentCode(studentCode);
        entity.Gender = gender;
        entity.MajorId = majorId;
        entity.Gpa = gpa;
        entity.IsActive = isActive;
        entity.PortfolioUrl = NormalizePortfolio(portfolioUrl);
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteUserAsync(Guid userId, CancellationToken ct)
    {
        var entity = await _db.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
        if (entity is null) return;

        entity.IsActive = false;
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    public async Task SetSingleRoleAsync(Guid userId, Guid roleId, CancellationToken ct)
    {
        var existing = _db.UserRoles.Where(x => x.UserId == userId);
        _db.UserRoles.RemoveRange(existing);

        var linking = new UserRole
        {
            UserRoleId = Guid.NewGuid(),
            UserId = userId,
            RoleId = roleId
        };

        _db.UserRoles.Add(linking);
        await _db.SaveChangesAsync(ct);
    }

    public async Task UpdateProfileAsync(
        Guid userId,
        string displayName,
        string? phone,
        string? gender,
        string? skillsJson,
        string? skillLevelsJson,
        bool skillsCompleted,
        string? portfolioUrl,
        CancellationToken ct)
    {
        var entity = await _db.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
        if (entity is null)
            throw new NotFoundException("Không tìm thấy người dùng.");

        entity.DisplayName = displayName;
        entity.Phone = phone;
        entity.Gender = gender;
        entity.Skills = skillsJson;
        entity.SkillLevels = skillLevelsJson;
        entity.SkillsCompleted = skillsCompleted;
        entity.PortfolioUrl = NormalizePortfolio(portfolioUrl);
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    public async Task UpsertStaffProfileAsync(Guid userId, StaffProfileWrite data, CancellationToken ct)
    {
        var user = await _db.Users.Include(u => u.StaffProfile).FirstOrDefaultAsync(u => u.UserId == userId, ct)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");

        user.DisplayName = data.DisplayName;
        user.Phone = data.Phone;
        user.MajorId = data.MajorId;
        user.PortfolioUrl = NormalizePortfolio(data.PortfolioUrl);
        user.UpdatedAt = DateTime.UtcNow;

        var profile = user.StaffProfile;
        if (profile is null)
        {
            profile = new StaffProfile { UserId = userId };
            _db.StaffProfiles.Add(profile);
        }
        profile.AcademicTitle = data.AcademicTitle;
        profile.Department = data.Department;
        profile.ResearchAreas = data.ResearchAreasJson;
        profile.Bio = data.Bio;
        profile.OfficeHours = data.OfficeHours;
        profile.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    public async Task UpdateDesiredPositionAsync(Guid userId, Guid? desiredPositionId, CancellationToken ct)
    {
        var entity = await _db.Users.FirstOrDefaultAsync(u => u.UserId == userId, ct);
        if (entity is null)
            throw new NotFoundException("Không tìm thấy người dùng.");

        entity.DesiredPositionId = desiredPositionId;
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    private static string? NormalizePortfolio(string? raw)
        => string.IsNullOrWhiteSpace(raw) ? null : raw.Trim();
}
