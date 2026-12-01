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
            await (from u in _db.users
                   join ur in _db.user_roles on u.user_id equals ur.user_id
                   join r in _db.roles on ur.role_id equals r.role_id
                   where u.is_active
                         && u.email.ToLower() == normalized
                         && r.name == "mentor"
                   select u)
            .FirstOrDefaultAsync(ct);

        if (mentor is null)
            throw new BadRequestException(
                $"Không tìm thấy mentor có email '{email}'.");

        return mentor.user_id;
    }
}
