using Teammy.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Infrastructure.Persistence;

namespace Teammy.Infrastructure.Topics;

public sealed class MentorLookupService : IMentorLookupService
{
    private readonly AppDbContext _db;

    public MentorLookupService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<Guid> GetMentorIdByEmailAsync(string email, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(email))
            throw new BadRequestException("Vui lòng nhập email mentor.");

        var normalized = email.Trim().ToLowerInvariant();

        var mentor =
            await (from u in _db.Users
                   join ur in _db.UserRoles on u.UserId equals ur.UserId
                   join r in _db.Roles on ur.RoleId equals r.RoleId
                   where u.IsActive
                         && u.Email.ToLower() == normalized
                         && r.Name == "mentor"
                   select u)
            .FirstOrDefaultAsync(ct);

        if (mentor is null)
            throw new BadRequestException(
                $"Không tìm thấy mentor có email '{email}'.");

        return mentor.UserId;
    }
}
