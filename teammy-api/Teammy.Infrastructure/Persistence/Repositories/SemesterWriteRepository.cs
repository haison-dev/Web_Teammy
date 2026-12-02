using Microsoft.EntityFrameworkCore;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence.Repositories;

public sealed class SemesterWriteRepository(AppDbContext db) : ISemesterWriteRepository
{
    public async Task<Guid> EnsureByCodeAsync(string anySemesterText, CancellationToken ct)
    {
        var (season, year) = SemesterCode.Parse(anySemesterText);

        var exist = await db.Semesters.AsNoTracking()
            .Where(s => s.Season!.ToLower() == season.ToLower() && s.Year == year)
            .Select(s => (Guid?)s.SemesterId)
            .FirstOrDefaultAsync(ct);

        if (exist is not null) return exist.Value;

        var (start, end) = DefaultWindow(season, year);

        var e = new Semester
        {
            SemesterId = Guid.NewGuid(),
            Season      = season,              
            Year        = year,                
            StartDate  = start,               
            EndDate    = end,                 
            IsActive   = false,              
        };

        db.Semesters.Add(e);
        await db.SaveChangesAsync(ct);
        return e.SemesterId;
    }
    private static (DateOnly start, DateOnly end) DefaultWindow(string season, int year)
        => season switch
        {
            "SPRING" => (new DateOnly(year, 1, 1),  new DateOnly(year, 4, 30)),
            "SUMMER" => (new DateOnly(year, 5, 1),  new DateOnly(year, 8, 31)),
            "FALL"   => (new DateOnly(year, 9, 1),  new DateOnly(year, 12, 31)),
            _        => throw new ArgumentOutOfRangeException(nameof(season), $"Mùa học không xác định: {season}")
        };
}
