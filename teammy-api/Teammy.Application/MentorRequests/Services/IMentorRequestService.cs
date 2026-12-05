using Teammy.Application.MentorRequests.Dtos;

namespace Teammy.Application.MentorRequests.Services;

public interface IMentorRequestService
{
    Task<IReadOnlyList<MentorRequestDto>> ListAsync(Guid groupId, Guid currentUserId, CancellationToken ct);
    Task<MentorRequestDetailDto> GetAsync(Guid groupId, Guid requestId, Guid currentUserId, CancellationToken ct);
    Task<Guid> CreateAsync(Guid groupId, Guid mentorId, CreateMentorRequestRequest req, CancellationToken ct);
    Task<Guid> SubmitAsync(Guid groupId, Guid requestId, Guid userId, SubmitWorkInput input, CancellationToken ct);
    Task ReviewAsync(Guid groupId, Guid requestId, Guid submissionId, Guid mentorId, ReviewSubmissionRequest req, CancellationToken ct);
    Task CancelAsync(Guid groupId, Guid requestId, Guid mentorId, CancellationToken ct);
    Task<RequestFileContent> OpenFileAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct);
}
