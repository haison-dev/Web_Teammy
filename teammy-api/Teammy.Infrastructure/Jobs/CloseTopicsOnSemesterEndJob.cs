using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Teammy.Infrastructure.Persistence;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Services;

namespace Teammy.Infrastructure.Jobs;

public sealed class CloseTopicsOnSemesterEndJob : BackgroundService
{
    private static readonly TimeSpan MinDelay = TimeSpan.FromMinutes(1);
    private static readonly TimeSpan FallbackDelay = TimeSpan.FromHours(12);
    // Task.Delay(TimeSpan) chỉ hỗ trợ tối đa int.MaxValue mili giây (khoảng 24,8 ngày).
    private static readonly TimeSpan MaxDelay = TimeSpan.FromMilliseconds(int.MaxValue);
    private static readonly TimeZoneInfo VietnamTimeZone = ResolveVietnamTimeZone();
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<CloseTopicsOnSemesterEndJob> _logger;

    public CloseTopicsOnSemesterEndJob(
        IServiceScopeFactory scopeFactory,
        ILogger<CloseTopicsOnSemesterEndJob> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var nowVn = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, VietnamTimeZone);
                var today = DateOnly.FromDateTime(nowVn);
                await RunTransitionsAsync(today, stoppingToken);

                var nextRun = today.AddDays(1).ToDateTime(new TimeOnly(0, 5));
                var nextRunUtc = TimeZoneInfo.ConvertTimeToUtc(nextRun, VietnamTimeZone);
                var delay = nextRunUtc - DateTime.UtcNow;
                if (delay < MinDelay)
                    delay = MinDelay;
                else if (delay > MaxDelay)
                    delay = MaxDelay;

                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "CloseTopicsOnSemesterEndJob bị lỗi. Sẽ thử lại sau.");
                await Task.Delay(FallbackDelay, stoppingToken);
            }
        }
    }

    private async Task RunTransitionsAsync(DateOnly today, CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var services = scope.ServiceProvider;
        var db = services.GetRequiredService<AppDbContext>();
        await services.GetRequiredService<IGroupScheduledTransitionsService>().RunScheduledTransitionsAsync(today, ct);
        await services.GetRequiredService<IRecruitmentPostRepository>().ExpireOpenPostsAsync(DateTime.UtcNow, ct);
        await services.GetRequiredService<IInvitationRepository>().ExpirePendingAsync(DateTime.UtcNow, ct);
        await CloseSelectionWindowsAsync(db, today, ct);

        var affected = await db.Topics
            .Where(t => t.Status == "open" && t.Semester.EndDate.HasValue && t.Semester.EndDate.Value < today)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.Status, t => "closed"), ct);

        if (affected > 0)
            _logger.LogInformation("Đã đóng {Count} đề tài của các học kỳ đã kết thúc.", affected);
    }

    private static async Task CloseSelectionWindowsAsync(AppDbContext db, DateOnly today, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var endedTeamSelection = db.SemesterPolicies.Where(p => p.TeamSelfSelectEnd < today).Select(p => p.SemesterId);
        var endedTopicSelection = db.SemesterPolicies.Where(p => p.TopicSelfSelectEnd < today).Select(p => p.SemesterId);
        await db.RecruitmentPosts.Where(p => p.Status == "open" && endedTeamSelection.Contains(p.SemesterId))
            .ExecuteUpdateAsync(update => update.SetProperty(p => p.Status, "closed").SetProperty(p => p.UpdatedAt, now), ct);
        await db.Candidates.Where(c => c.Status == "pending" && (c.Post.Status != "open"
                || endedTeamSelection.Contains(c.Post.SemesterId)))
            .ExecuteUpdateAsync(update => update.SetProperty(c => c.Status, "expired").SetProperty(c => c.UpdatedAt, now), ct);
        await db.Invitations.Where(i => i.Status == "pending" && (i.TopicId == null
                ? endedTeamSelection.Contains(i.Group.SemesterId) : endedTopicSelection.Contains(i.Group.SemesterId)))
            .ExecuteUpdateAsync(update => update.SetProperty(i => i.Status, "expired").SetProperty(i => i.RespondedAt, now), ct);
    }

    private static TimeZoneInfo ResolveVietnamTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time");
        }
    }
}
