using Microsoft.Extensions.Logging;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Common.Utils;
using Teammy.Application.Deliverables.Dtos;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Deliverables.Services;

public sealed class DeliverableService(
    IDeliverableQueries queries,
    IDeliverableRepository repository,
    IScheduleQueries schedule,
    ISemesterReadOnlyQueries semesters,
    IGroupReadOnlyQueries groupQueries,
    IGroupAccessQueries access,
    IFileStorage storage,
    IUnitOfWork unitOfWork,
    IActivityLogService activityLog,
    ILogger<DeliverableService> logger) : IDeliverableService
{
    private const int MaxNameLength = 200;
    private const int MaxTextLength = 1000;

    public async Task<DeliverableOverviewDto> GetOverviewAsync(Guid semesterId, CancellationToken ct)
    {
        _ = await semesters.GetByIdAsync(semesterId, ct) ?? throw new NotFoundException("Không tìm thấy học kỳ.");
        var requirements = await queries.ListRequirementsAsync(semesterId, ct);
        var statuses = (await queries.ListLatestStatusesAsync(semesterId, ct)).ToLookup(s => s.GroupId);
        var groups = (await queries.ListGroupsAsync(semesterId, ct))
            .Select(g => new DeliverableGroupStatusDto(g.GroupId, g.GroupName,
                statuses[g.GroupId].Select(s => new DeliverableStatusDto(s.RequirementId, s.LatestVersion, s.SubmittedAt, s.IsLate)).ToList()))
            .ToList();
        return new DeliverableOverviewDto(requirements, groups);
    }

    public async Task<DeliverableRequirementDto> CreateRequirementAsync(Guid milestoneId, DeliverableRequirementRequest req, CancellationToken ct)
    {
        var model = Validate(req);
        _ = await schedule.GetMilestoneAsync(milestoneId, ct) ?? throw new NotFoundException("Không tìm thấy mốc lịch.");
        var id = await repository.CreateRequirementAsync(milestoneId, model, ct);
        return (await RequireRequirementAsync(id, ct)).Requirement;
    }

    public async Task<DeliverableRequirementDto> UpdateRequirementAsync(Guid requirementId, DeliverableRequirementRequest req, CancellationToken ct)
    {
        var model = Validate(req);
        await unitOfWork.ExecuteAsync(async () =>
        {
            var current = (await RequireRequirementAsync(requirementId, ct)).Requirement;
            if (current.SubmissionCount > 0 && current.Kind != model.Kind)
                throw new ConflictException("Yêu cầu đã có bài nộp, không thể đổi loại.");
            await repository.UpdateRequirementAsync(requirementId, model, ct);
        }, ct);
        return (await RequireRequirementAsync(requirementId, ct)).Requirement;
    }

    public async Task DeleteRequirementAsync(Guid requirementId, CancellationToken ct)
    {
        await RequireRequirementAsync(requirementId, ct);
        await unitOfWork.ExecuteAsync(async () =>
        {
            if ((await RequireRequirementAsync(requirementId, ct)).Requirement.SubmissionCount > 0)
                throw new ConflictException("Yêu cầu đã có bài nộp, không xóa được.");
            await repository.DeleteRequirementAsync(requirementId, ct);
        }, ct);
    }

    public async Task<IReadOnlyList<GroupDeliverableDto>> ListForGroupAsync(Guid groupId, Guid currentUserId, CancellationToken ct)
    {
        var group = await EnsureViewerAsync(groupId, currentUserId, ct);
        var requirements = await queries.ListRequirementsAsync(group.SemesterId, ct);
        var submissions = (await queries.ListSubmissionsAsync(groupId, ct)).ToLookup(s => s.RequirementId, s => s.Submission);
        var canSubmitBase = group.Status != "closed" && await access.IsLeaderAsync(groupId, currentUserId, ct);
        return requirements.Select(r => new GroupDeliverableDto(r.RequirementId, r.MilestoneId, r.MilestoneName, r.Name, r.Kind, r.Description,
            r.DueUtc, r.AllowResubmit, r.SortOrder, canSubmitBase && (r.AllowResubmit || !submissions[r.RequirementId].Any()),
            submissions[r.RequirementId].ToList())).ToList();
    }

    public async Task<DeliverableSubmissionDto> SubmitAsync(Guid groupId, Guid requirementId, Guid userId, SubmitDeliverableInput input, CancellationToken ct)
    {
        var note = Clean(input.Note, MaxTextLength, "Ghi chú");
        var link = Clean(input.LinkUrl, MaxTextLength, "Link");
        if (link is not null && !(Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps))
            throw new BadRequestException("Link bài nộp phải bắt đầu bằng https://.");
        if (input.Files.Count > UploadRules.MaxFilesPerSubmission)
            throw new BadRequestException($"Mỗi lần nộp tối đa {UploadRules.MaxFilesPerSubmission} tệp.");
        var rules = input.Files.Select(f => UploadRules.Validate(f.FileName, f.Length)).ToList();

        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (group.Status == "closed")
            throw new ConflictException("Nhóm đã đóng, không thể nộp sản phẩm.");
        if (!await access.IsLeaderAsync(groupId, userId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm mới được nộp sản phẩm.");

        // Yêu cầu phải thuộc mốc của đúng học kỳ mà nhóm đang học.
        var record = await queries.GetRequirementAsync(requirementId, ct);
        if (record is null || record.SemesterId != group.SemesterId)
            throw new NotFoundException("Không tìm thấy yêu cầu nộp trong học kỳ của nhóm.");
        var requirement = record.Requirement;
        EnsureContentMatchesKind(requirement.Kind, link is not null, input.Files.Count);
        if (!requirement.AllowResubmit && await queries.HasSubmissionAsync(requirementId, groupId, ct))
            throw new ConflictException("Yêu cầu này không cho nộp lại.");

        // Lưu nội dung tệp trước; ghi DB lỗi thì xóa lại các tệp vừa lưu.
        var stored = new List<StoredDeliverableFile>();
        Guid submissionId;
        try
        {
            for (var i = 0; i < input.Files.Count; i++)
            {
                var file = input.Files[i];
                var key = await storage.SaveAsync(file.Content, rules[i].Extension, ct);
                var contentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType.Trim();
                stored.Add(new StoredDeliverableFile(key, rules[i].FileName, contentType[..Math.Min(contentType.Length, 100)], file.Length));
            }

            submissionId = await unitOfWork.ExecuteAsync(
                () => repository.AddSubmissionAsync(requirementId, groupId, userId, note, link, stored, ct), ct);
        }
        catch
        {
            await DeleteStoredAsync(stored.Select(f => f.StorageKey));
            throw;
        }

        await NotifyAsync(userId, groupId, requirementId, requirement.Name, ct);
        return await queries.GetSubmissionAsync(submissionId, ct) ?? throw new NotFoundException("Không tìm thấy bài nộp vừa lưu.");
    }

    public async Task<DeliverableFileContent> OpenFileAsync(Guid groupId, Guid fileId, Guid currentUserId, CancellationToken ct)
    {
        await EnsureViewerAsync(groupId, currentUserId, ct);
        var file = await queries.FindFileAsync(fileId, ct);
        if (file is null || file.GroupId != groupId)
            throw new NotFoundException("Không tìm thấy tệp trong nhóm.");
        var content = await storage.OpenReadAsync(file.StorageKey, ct)
            ?? throw new NotFoundException("Nội dung tệp không còn trên máy chủ.");
        return new DeliverableFileContent(content, file.FileName, file.ContentType);
    }

    private async Task<GroupDetailDto> EnsureViewerAsync(Guid groupId, Guid userId, CancellationToken ct)
    {
        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await access.CanViewWorkspaceAsync(groupId, userId, ct))
            throw new ForbiddenException("Bạn không được xem sản phẩm nộp của nhóm này.");
        return group;
    }

    private async Task<DeliverableRequirementRecord> RequireRequirementAsync(Guid requirementId, CancellationToken ct)
        => await queries.GetRequirementAsync(requirementId, ct) ?? throw new NotFoundException("Không tìm thấy yêu cầu nộp.");

    private static void EnsureContentMatchesKind(string kind, bool hasLink, int fileCount)
    {
        switch (kind)
        {
            case "file" when fileCount == 0 || hasLink:
                throw new BadRequestException("Yêu cầu này chỉ nhận tệp: vui lòng đính kèm ít nhất một tệp và không dán link.");
            case "link" when !hasLink || fileCount > 0:
                throw new BadRequestException("Yêu cầu này chỉ nhận link: vui lòng dán link và không đính kèm tệp.");
            case "any" when !hasLink && fileCount == 0:
                throw new BadRequestException("Vui lòng đính kèm tệp hoặc dán link bài nộp.");
        }
    }

    private static DeliverableRequirementModel Validate(DeliverableRequirementRequest req)
    {
        var name = Clean(req.Name, MaxNameLength, "Tên yêu cầu") ?? throw new BadRequestException("Vui lòng nhập tên yêu cầu nộp.");
        if (req.DueUtc == default)
            throw new BadRequestException("Vui lòng nhập hạn nộp.");
        var kind = req.Kind?.Trim().ToLowerInvariant();
        if (kind is not ("file" or "link" or "any"))
            throw new BadRequestException("Loại yêu cầu không hợp lệ. Giá trị cho phép: file, link, any.");
        return new DeliverableRequirementModel(name, kind, Clean(req.Description, MaxTextLength, "Mô tả"),
            UtcTime.ToUtc(req.DueUtc), req.AllowResubmit, req.SortOrder);
    }

    private static string? Clean(string? value, int maxLength, string label)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length > maxLength ? throw new BadRequestException($"{label} tối đa {maxLength} ký tự.") : trimmed;
    }

    // Chỉ gọi sau khi dữ liệu đã lưu: lỗi gửi thông báo không được làm thao tác báo thất bại.
    private async Task NotifyAsync(Guid actorId, Guid groupId, Guid requirementId, string requirementName, CancellationToken ct)
    {
        try
        {
            await activityLog.LogAsync(new ActivityLogCreateRequest(actorId, "deliverable", "DELIVERABLE_SUBMITTED")
            {
                GroupId = groupId,
                EntityId = requirementId,
                Message = $"Trưởng nhóm đã nộp sản phẩm: {requirementName}.",
                NotifyGroup = true
            }, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gửi được thông báo nộp sản phẩm cho yêu cầu {RequirementId}.", requirementId);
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
