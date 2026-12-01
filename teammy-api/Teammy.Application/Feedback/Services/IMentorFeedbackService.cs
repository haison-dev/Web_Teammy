using Teammy.Application.Feedback.Dtos;

namespace Teammy.Application.Feedback.Services;

public interface IMentorFeedbackService
{
    Task<Guid> SubmitAsync(Guid groupId, Guid mentorUserId, SubmitGroupFeedbackRequest req, CancellationToken ct);
    Task<GroupFeedbackPageDto> ListAsync(Guid groupId, Guid currentUserId, string? status, int page, int pageSize, CancellationToken ct);
    Task UpdateStatusAsync(Guid groupId, Guid feedbackId, Guid leaderUserId, UpdateGroupFeedbackStatusRequest req, CancellationToken ct);
    Task UpdateAsync(Guid groupId, Guid feedbackId, Guid mentorUserId, UpdateGroupFeedbackRequest req, CancellationToken ct);
    Task DeleteAsync(Guid groupId, Guid feedbackId, Guid mentorUserId, CancellationToken ct);
}
