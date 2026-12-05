using System.ComponentModel.DataAnnotations;

namespace Teammy.Application.MentorRequests.Dtos;

public sealed class CreateMentorRequestRequest
{
    [Required]
    public string Title { get; init; } = string.Empty;

    public string? Description { get; init; }

    public DateTime? DueAt { get; init; }
}

public sealed class ReviewSubmissionRequest
{
    /// <summary>"approved" (đạt) hoặc "changes_requested" (cần sửa).</summary>
    [Required]
    public string Decision { get; init; } = string.Empty;

    public string? Comment { get; init; }

    public int? Rating { get; init; }
}

/// <summary>Bài nộp đã tách khỏi HTTP: ghi chú, link và nội dung các tệp đính kèm.</summary>
public sealed record SubmitWorkInput(string? Note, string? LinkUrl, IReadOnlyList<RequestUploadFile> Files);

public sealed record RequestUploadFile(string FileName, string? ContentType, long Length, Stream Content);

public sealed record RequestFileContent(Stream Content, string FileName, string ContentType);

/// <summary>Tệp đã lưu vào kho, chờ ghi vào cơ sở dữ liệu.</summary>
public sealed record StoredRequestFile(string StorageKey, string FileName, string ContentType, long FileSize);

public sealed record RequestFileRecord(Guid FileId, Guid GroupId, string StorageKey, string FileName, string ContentType);

/// <summary>DownloadPath tương đối với gốc API (không có tiền tố "api/").</summary>
public sealed record RequestFileDto(Guid FileId, string FileName, string ContentType, long FileSize, string DownloadPath);

public sealed record RequestReviewDto(string Decision, string? Comment, int? Rating, Guid ReviewerId, string ReviewerName, DateTime ReviewedAt);

public sealed record RequestSubmissionDto(
    Guid SubmissionId,
    int Version,
    Guid SubmittedBy,
    string SubmitterName,
    string? SubmitterAvatar,
    string? Note,
    string? LinkUrl,
    DateTime SubmittedAt,
    IReadOnlyList<RequestFileDto> Files,
    RequestReviewDto? Review);

public sealed record MentorRequestDto(
    Guid RequestId,
    Guid GroupId,
    Guid MentorId,
    string MentorName,
    string? MentorAvatar,
    string Title,
    string? Description,
    DateTime? DueAt,
    string Status,
    bool IsOverdue,
    int SubmissionCount,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record MentorRequestDetailDto(MentorRequestDto Request, IReadOnlyList<RequestSubmissionDto> Submissions);

public sealed record MentorRequestCreateModel(Guid GroupId, Guid MentorId, string Title, string? Description, DateTime? DueAt);
