using Teammy.Application.MentorRequests.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IMentorRequestQueries
{
    /// <summary>Yêu cầu của nhóm, mới nhất trước. IsOverdue do service tính.</summary>
    Task<IReadOnlyList<MentorRequestDto>> ListForGroupAsync(Guid groupId, CancellationToken ct);
    Task<MentorRequestDto?> GetAsync(Guid requestId, CancellationToken ct);
    /// <summary>Các lần nộp của yêu cầu theo thứ tự lần nộp, kèm tệp và kết quả duyệt.</summary>
    Task<IReadOnlyList<RequestSubmissionDto>> ListSubmissionsAsync(Guid requestId, CancellationToken ct);
    Task<RequestFileRecord?> FindFileAsync(Guid fileId, CancellationToken ct);
}
