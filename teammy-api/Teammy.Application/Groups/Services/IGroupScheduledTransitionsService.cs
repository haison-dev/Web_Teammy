namespace Teammy.Application.Groups.Services;

public interface IGroupScheduledTransitionsService
{
    Task RunScheduledTransitionsAsync(DateOnly today, CancellationToken ct);
}
