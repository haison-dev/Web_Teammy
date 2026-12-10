using System.ComponentModel.DataAnnotations;

namespace Teammy.Application.Deliverables.Dtos;

public sealed class DeliverableRequirementRequest
{
    [Required]
    public string Name { get; init; } = string.Empty;

    /// <summary>"file", "link" hoặc "any".</summary>
    [Required]
    public string Kind { get; init; } = string.Empty;

    public string? Description { get; init; }

    public DateTime DueUtc { get; init; }

    public bool AllowResubmit { get; init; }

    public int SortOrder { get; init; }
}

public sealed record DeliverableRequirementModel(string Name, string Kind, string? Description, DateTime DueUtc, bool AllowResubmit, int SortOrder);

public sealed record DeliverableRequirementDto(
    Guid RequirementId,
    Guid MilestoneId,
    string MilestoneName,
    string Name,
    string Kind,
    string? Description,
    DateTime DueUtc,
    bool AllowResubmit,
    int SortOrder,
    int SubmissionCount);

/// <summary>Yêu cầu nộp kèm học kỳ của mốc, để kiểm tra nhóm có thuộc đúng kỳ không.</summary>
public sealed record DeliverableRequirementRecord(DeliverableRequirementDto Requirement, Guid SemesterId);

public sealed record DeliverableGroupRef(Guid GroupId, string GroupName);

/// <summary>Lần nộp mới nhất của một nhóm cho một yêu cầu.</summary>
public sealed record DeliverableStatusRow(Guid GroupId, Guid RequirementId, int LatestVersion, DateTime SubmittedAt, bool IsLate);

public sealed record DeliverableStatusDto(Guid RequirementId, int LatestVersion, DateTime SubmittedAt, bool IsLate);

public sealed record DeliverableGroupStatusDto(Guid GroupId, string GroupName, IReadOnlyList<DeliverableStatusDto> Statuses);

public sealed record DeliverableOverviewDto(IReadOnlyList<DeliverableRequirementDto> Requirements, IReadOnlyList<DeliverableGroupStatusDto> Groups);

public sealed record DeliverableFileDto(Guid FileId, string FileName, long SizeBytes);

public sealed record DeliverableSubmissionDto(
    Guid SubmissionId,
    int Version,
    Guid SubmittedById,
    string SubmittedByName,
    DateTime SubmittedAt,
    string? LinkUrl,
    string? Note,
    bool IsLate,
    IReadOnlyList<DeliverableFileDto> Files);

public sealed record DeliverableSubmissionRow(Guid RequirementId, DeliverableSubmissionDto Submission);

public sealed record GroupDeliverableDto(
    Guid RequirementId,
    Guid MilestoneId,
    string MilestoneName,
    string Name,
    string Kind,
    string? Description,
    DateTime DueUtc,
    bool AllowResubmit,
    int SortOrder,
    bool CanSubmit,
    IReadOnlyList<DeliverableSubmissionDto> Submissions);

/// <summary>Bài nộp đã tách khỏi HTTP: ghi chú, link và nội dung các tệp đính kèm.</summary>
public sealed record SubmitDeliverableInput(string? Note, string? LinkUrl, IReadOnlyList<DeliverableUploadFile> Files);

public sealed record DeliverableUploadFile(string FileName, string? ContentType, long Length, Stream Content);

public sealed record DeliverableFileContent(Stream Content, string FileName, string ContentType);

/// <summary>Tệp đã lưu vào kho, chờ ghi vào cơ sở dữ liệu.</summary>
public sealed record StoredDeliverableFile(string StorageKey, string FileName, string ContentType, long SizeBytes);

public sealed record DeliverableFileRecord(Guid FileId, Guid GroupId, string StorageKey, string FileName, string ContentType);
