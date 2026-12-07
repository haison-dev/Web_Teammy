using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.MentorRequests.Dtos;

namespace Teammy.Application.MentorRequests.Services;

public sealed class MentorRequestService(
    IMentorRequestQueries queries,
    IMentorRequestRepository repository,
    IGroupReadOnlyQueries groupQueries,
    IGroupAccessQueries access,
    IFileStorage storage,
    IUnitOfWork unitOfWork,
    IActivityLogService activityLog,
    ILogger<MentorRequestService> logger) : IMentorRequestService
{
    private const int MaxTitleLength = 200;
    private const int MaxDescriptionLength = 4000;
    private const int MaxNoteLength = 2000;
    private const int MaxLinkLength = 500;
    private const int MaxFilesPerSubmission = 5;

    public async Task<IReadOnlyList<MentorRequestDto>> ListAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        return (await queries.ListForGroupAsync(groupId, ct)).Select(WithOverdue).ToList();
    }

    public async Task<MentorRequestDetailDto> GetAsync(Guid groupId, Guid requestId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        var request = await FindInGroupAsync(groupId, requestId, ct);
        return new MentorRequestDetailDto(request, await queries.ListSubmissionsAsync(requestId, ct));
    }

    public async Task<Guid> CreateAsync(Guid groupId, Guid mentorId, CreateMentorRequestRequest req, CancellationToken ct)
    {
        var title = Clean(req.Title, MaxTitleLength, "Tiêu đề") ?? throw new BadRequestException("Vui lòng nhập tiêu đề yêu cầu.");
        var description = Clean(req.Description, MaxDescriptionLength, "Mô tả");
        var dueAt = UtcTime.ToUtc(req.DueAt);
        if (dueAt <= DateTime.UtcNow)
            throw new BadRequestException("Hạn nộp phải sau thời điểm hiện tại.");

        await EnsureMentorOfOpenGroupAsync(groupId, mentorId, ct);

        var requestId = await repository.CreateAsync(new MentorRequestCreateModel(groupId, mentorId, title, description, dueAt), ct);
        await NotifyAsync(mentorId, "MENTOR_REQUEST_CREATED", groupId, requestId, $"Mentor giao yêu cầu mới: {title}.", null, ct);
        return requestId;
    }

    public async Task<Guid> SubmitAsync(Guid groupId, Guid requestId, Guid userId, SubmitWorkInput input, CancellationToken ct)
    {
        var note = Clean(input.Note, MaxNoteLength, "Ghi chú");
        var link = Clean(input.LinkUrl, MaxLinkLength, "Link");
        if (link is not null && !(Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"))
            throw new BadRequestException("Link bài nộp phải bắt đầu bằng http:// hoặc https://.");
        if (input.Files.Count > MaxFilesPerSubmission)
            throw new BadRequestException($"Mỗi lần nộp tối đa {MaxFilesPerSubmission} tệp.");
        if (input.Files.Count == 0 && link is null)
            throw new BadRequestException("Vui lòng đính kèm tệp hoặc dán link bài nộp.");
        var rules = input.Files.Select(f => UploadRules.Validate(f.FileName, f.Length)).ToList();

        await EnsureGroupOpenAsync(groupId, ct);
        if (!await access.IsMemberAsync(groupId, userId, ct))
            throw new ForbiddenException("Chỉ thành viên nhóm mới được nộp bài.");
        var request = await FindInGroupAsync(groupId, requestId, ct);
        if (request.Status is not ("open" or "changes_requested"))
            throw new ConflictException(request.Status switch
            {
                "submitted" => "Bài nộp đang chờ mentor duyệt, chưa thể nộp thêm.",
                "approved" => "Yêu cầu đã được mentor duyệt đạt.",
                _ => "Yêu cầu đã bị hủy."
            });

        // Lưu nội dung tệp trước; ghi DB lỗi thì xóa lại các tệp vừa lưu.
        var stored = new List<StoredRequestFile>();
        Guid submissionId;
        try
        {
            for (var i = 0; i < input.Files.Count; i++)
            {
                var file = input.Files[i];
                var key = await storage.SaveAsync(file.Content, rules[i].Extension, ct);
                var contentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType.Trim();
                stored.Add(new StoredRequestFile(key, rules[i].FileName, contentType[..Math.Min(contentType.Length, 100)], file.Length));
            }

            submissionId = await unitOfWork.ExecuteAsync(async () =>
            {
                await SetStatusAsync(request, "submitted", ct);
                return await repository.AddSubmissionAsync(requestId, userId, note, link, stored, ct);
            }, ct);
        }
        catch
        {
            await DeleteStoredAsync(stored.Select(f => f.StorageKey));
            throw;
        }

        await NotifyAsync(userId, "MENTOR_REQUEST_SUBMITTED", groupId, requestId, $"Nhóm đã nộp bài cho yêu cầu: {request.Title}.", [request.MentorId], ct);
        return submissionId;
    }

    public async Task ReviewAsync(Guid groupId, Guid requestId, Guid submissionId, Guid mentorId, ReviewSubmissionRequest req, CancellationToken ct)
    {
        var decision = req.Decision?.Trim().ToLowerInvariant();
        if (decision is not ("approved" or "changes_requested"))
            throw new BadRequestException("Kết quả duyệt không hợp lệ. Giá trị cho phép: approved, changes_requested.");
        var comment = Clean(req.Comment, MaxDescriptionLength, "Nhận xét");
        if (decision == "changes_requested" && comment is null)
            throw new BadRequestException("Vui lòng ghi rõ điều nhóm cần sửa.");
        if (req.Rating is < 1 or > 5)
            throw new BadRequestException("Rating phải từ 1 đến 5.");

        await EnsureMentorOfOpenGroupAsync(groupId, mentorId, ct);
        var request = await FindInGroupAsync(groupId, requestId, ct);
        if (request.Status != "submitted")
            throw new ConflictException("Yêu cầu không có bài nộp nào đang chờ duyệt.");

        // Chỉ nhận lần nộp thuộc đúng yêu cầu của nhóm này.
        var submission = (await queries.ListSubmissionsAsync(requestId, ct)).FirstOrDefault(s => s.SubmissionId == submissionId)
            ?? throw new NotFoundException("Không tìm thấy lần nộp trong yêu cầu này.");
        if (submission.Review is not null)
            throw new ConflictException("Lần nộp này đã được duyệt.");

        await unitOfWork.ExecuteAsync(async () =>
        {
            await SetStatusAsync(request, decision, ct);
            if (!await repository.ReviewAsync(submissionId, decision, comment, req.Rating, mentorId, ct))
                throw new ConflictException("Lần nộp này đã được duyệt.");
        }, ct);

        var message = decision == "approved"
            ? $"Mentor đã duyệt đạt yêu cầu: {request.Title}."
            : $"Mentor yêu cầu nhóm sửa và nộp lại: {request.Title}.";
        await NotifyAsync(mentorId, "MENTOR_REQUEST_REVIEWED", groupId, requestId, message, null, ct);
    }

    public async Task CancelAsync(Guid groupId, Guid requestId, Guid mentorId, CancellationToken ct)
    {
        await EnsureMentorOfOpenGroupAsync(groupId, mentorId, ct);
        var request = await FindInGroupAsync(groupId, requestId, ct);
        if (request.Status is "approved" or "cancelled")
            throw new ConflictException("Yêu cầu đã kết thúc, không thể hủy.");

        await SetStatusAsync(request, "cancelled", ct);
        await NotifyAsync(mentorId, "MENTOR_REQUEST_CANCELLED", groupId, requestId, $"Mentor đã hủy yêu cầu: {request.Title}.", null, ct);
    }

    public async Task<RequestFileContent> OpenFileAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        var file = await queries.FindFileAsync(fileId, ct);
        if (file is null || file.GroupId != groupId)
            throw new NotFoundException("Không tìm thấy tệp trong nhóm.");
        var content = await storage.OpenReadAsync(file.StorageKey, ct)
            ?? throw new NotFoundException("Nội dung tệp không còn trên máy chủ.");
        return new RequestFileContent(content, file.FileName, file.ContentType);
    }

    private async Task EnsureViewerAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        _ = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await access.CanViewWorkspaceAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không được xem yêu cầu của mentor trong nhóm này.");
    }

    private async Task EnsureGroupOpenAsync(Guid groupId, CancellationToken ct)
    {
        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (group.Status == "closed")
            throw new ConflictException("Nhóm đã đóng, không thể thao tác trên yêu cầu.");
    }

    private async Task EnsureMentorOfOpenGroupAsync(Guid groupId, Guid mentorId, CancellationToken ct)
    {
        await EnsureGroupOpenAsync(groupId, ct);
        if (!await access.IsMentorAsync(groupId, mentorId, ct))
            throw new ForbiddenException("Chỉ mentor được phân công cho nhóm mới được thực hiện.");
    }

    private async Task<MentorRequestDto> FindInGroupAsync(Guid groupId, Guid requestId, CancellationToken ct)
    {
        var request = await queries.GetAsync(requestId, ct);
        return request is null || request.GroupId != groupId
            ? throw new NotFoundException("Không tìm thấy yêu cầu trong nhóm.")
            : WithOverdue(request);
    }

    private async Task SetStatusAsync(MentorRequestDto request, string status, CancellationToken ct)
    {
        if (!await repository.TrySetStatusAsync(request.RequestId, request.Status, request.UpdatedAt, status, ct))
            throw new ConflictException("Yêu cầu vừa thay đổi. Vui lòng tải lại trang.");
    }

    // Quá hạn chỉ tính khi nhóm còn việc phải nộp (chưa nộp hoặc đang phải sửa).
    private static MentorRequestDto WithOverdue(MentorRequestDto request)
        => request with { IsOverdue = request.DueAt is { } due && due < DateTime.UtcNow && request.Status is "open" or "changes_requested" };

    private static string? Clean(string? value, int maxLength, string label)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length > maxLength ? throw new BadRequestException($"{label} tối đa {maxLength} ký tự.") : trimmed;
    }

    // Chỉ gọi sau khi dữ liệu đã lưu: lỗi gửi thông báo không được làm thao tác báo thất bại.
    private async Task NotifyAsync(Guid actorId, string action, Guid groupId, Guid requestId, string message, IReadOnlyCollection<Guid>? userIds, CancellationToken ct)
    {
        try
        {
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "group", action)
            {
                GroupId = groupId,
                EntityId = requestId,
                Message = message,
                NotifyUserIds = userIds,
                NotifyGroup = userIds is null
            }, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gửi được thông báo {Action} cho yêu cầu {RequestId}.", action, requestId);
        }
    }

    private async Task DeleteStoredAsync(IEnumerable<string> keys)
    {
        foreach (var key in keys)
        {
            try
            {
                await storage.DeleteAsync(key, CancellationToken.None);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                // Bài nộp đã bị hủy; tệp sót trên đĩa không ảnh hưởng người dùng nên chỉ ghi log.
                logger.LogWarning(ex, "Không xóa được tệp {StorageKey} trên đĩa.", key);
            }
        }
    }
}
