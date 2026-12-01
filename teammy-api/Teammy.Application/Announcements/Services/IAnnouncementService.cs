using Teammy.Application.Announcements.Dtos;

namespace Teammy.Application.Announcements.Services;

public interface IAnnouncementService
{
    Task<IReadOnlyList<AnnouncementDto>> ListAsync(Guid currentUserId, AnnouncementFilter filter, CancellationToken ct);
    Task<AnnouncementDto?> GetAsync(Guid announcementId, Guid currentUserId, CancellationToken ct);
    Task<AnnouncementDto> CreateAsync(Guid currentUserId, CreateAnnouncementRequest request, CancellationToken ct);
    Task<AnnouncementRecipientPreviewDto> PreviewRecipientsAsync(Guid currentUserId, AnnouncementRecipientPreviewRequest request, CancellationToken ct);
}
