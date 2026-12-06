using Teammy.Application.MentorRequests.Dtos;

namespace Teammy.Application.Common.Interfaces;

public interface IMentorRequestRepository
{
    Task<Guid> CreateAsync(MentorRequestCreateModel model, CancellationToken ct);
    Task<bool> TrySetStatusAsync(Guid requestId, string expectedStatus, DateTime expectedUpdatedAt, string status, CancellationToken ct);
    /// <summary>Thêm lần nộp mới (số lần nộp = lớn nhất hiện có + 1) cùng các tệp đính kèm.</summary>
    Task<Guid> AddSubmissionAsync(Guid requestId, Guid submittedBy, string? note, string? linkUrl, IReadOnlyList<StoredRequestFile> files, CancellationToken ct);
    /// <summary>Ghi kết quả duyệt; trả false nếu lần nộp đã được duyệt trước đó.</summary>
    Task<bool> ReviewAsync(Guid submissionId, string decision, string? comment, int? rating, Guid reviewerId, CancellationToken ct);
}
