using Teammy.Application.Announcements.Dtos;

namespace Teammy.Application.Announcements.Services;

public interface IAnnouncementPlanningOverviewService
{
    Task<AnnouncementPlanningOverviewDto> GetOverviewAsync(AnnouncementPlanningOverviewRequest request, CancellationToken ct);
}
