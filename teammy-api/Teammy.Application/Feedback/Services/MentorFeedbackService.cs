using Teammy.Application.Common.Exceptions;
using Teammy.Application.Activity.Dtos;
using Teammy.Application.Activity.Services;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Feedback.Dtos;

namespace Teammy.Application.Feedback.Services;

public sealed class MentorFeedbackService(
    IGroupReadOnlyQueries groupQueries,
    IGroupAccessQueries groupAccess,
    IGroupFeedbackRepository feedbackRepository,
    IGroupFeedbackReadOnlyQueries feedbackQueries,
    IActivityLogService activityLog) : IMentorFeedbackService
{
    private static readonly HashSet<string> AllowedStatusUpdates = new(StringComparer.OrdinalIgnoreCase)
    {
        "acknowledged",
        "follow_up_requested",
        "resolved"
    };

    public async Task<Guid> SubmitAsync(Guid groupId, Guid mentorUserId, SubmitGroupFeedbackRequest req, CancellationToken ct)
    {
        if (req is null) throw new BadRequestException("Vui lòng gửi dữ liệu phản hồi.");
        if (string.IsNullOrWhiteSpace(req.Category))
            throw new BadRequestException("Vui lòng chọn Category.");
        if (string.IsNullOrWhiteSpace(req.Summary))
            throw new BadRequestException("Vui lòng nhập Summary.");
        if (string.IsNullOrWhiteSpace(req.Details))
            throw new BadRequestException("Vui lòng nhập Details.");
        if (string.IsNullOrWhiteSpace(req.NextSteps))
            throw new BadRequestException("Vui lòng nhập NextSteps.");
        if (!req.Rating.HasValue || req.Rating < 1 || req.Rating > 5)
            throw new BadRequestException("Rating phải từ 1 đến 5.");

        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groupAccess.IsMentorAsync(groupId, mentorUserId, ct))
            throw new ForbiddenException("Chỉ mentor được phân công mới được gửi phản hồi.");
        if (group.Status == "closed")
            throw new ConflictException("Nhóm đã đóng, không thể gửi phản hồi.");

        var createModel = new GroupFeedbackCreateModel(
            groupId,
            group.SemesterId,
            mentorUserId,
            req.Category?.Trim(),
            req.Summary.Trim(),
            req.Details?.Trim(),
            req.Rating,
            req.Blockers?.Trim(),
            req.NextSteps?.Trim());

        var feedbackId = await feedbackRepository.CreateAsync(createModel, ct);
        await activityLog.LogAsync(new ActivityLogCreateRequest(mentorUserId, "group", "MENTOR_FEEDBACK_SUBMITTED")
        {
            GroupId = groupId,
            EntityId = feedbackId,
            Message = $"Mentor gửi phản hồi ({req.Category?.Trim()}).",
            Metadata = new { groupId, feedbackId },
            NotifyGroup = true
        }, ct);

        return feedbackId;
    }

    public async Task<GroupFeedbackPageDto> ListAsync(Guid groupId, Guid currentUserId, string? status, int page, int pageSize, CancellationToken ct)
    {
        _ = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groupAccess.CanViewWorkspaceAsync(groupId, currentUserId, ct))
            throw new ForbiddenException("Bạn không được xem phản hồi của mentor trong nhóm này.");

        var normalizedStatus = string.IsNullOrWhiteSpace(status) ? null : status.Trim().ToLowerInvariant();
        if (normalizedStatus is not null && !AllowedStatusUpdates.Contains(normalizedStatus) && !string.Equals(normalizedStatus, "submitted", StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Bộ lọc trạng thái không hợp lệ. Giá trị cho phép: submitted, acknowledged, follow_up_requested, resolved.");

        var normalizedPage = page < 1 ? 1 : page;
        var normalizedPageSize = pageSize < 1 ? 20 : pageSize;
        if (normalizedPageSize > 100)
            normalizedPageSize = 100;

        var skip = (normalizedPage - 1) * normalizedPageSize;
        var total = await feedbackQueries.CountForGroupAsync(groupId, normalizedStatus, ct);
        var list = await feedbackQueries.ListForGroupAsync(groupId, normalizedStatus, skip, normalizedPageSize, ct);
        return new GroupFeedbackPageDto(list, normalizedPage, normalizedPageSize, total);
    }

    public async Task UpdateStatusAsync(Guid groupId, Guid feedbackId, Guid leaderUserId, UpdateGroupFeedbackStatusRequest req, CancellationToken ct)
    {
        if (req is null) throw new BadRequestException("Vui lòng gửi dữ liệu phản hồi.");
        if (!AllowedStatusUpdates.Contains(req.Status))
            throw new BadRequestException("Trạng thái không hợp lệ. Giá trị cho phép: acknowledged, follow_up_requested, resolved.");

        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groupAccess.IsLeaderAsync(groupId, leaderUserId, ct))
            throw new ForbiddenException("Chỉ trưởng nhóm mới được thực hiện.");

        var feedback = await feedbackQueries.GetAsync(feedbackId, ct) ?? throw new NotFoundException("Không tìm thấy phản hồi.");
        if (feedback.GroupId != groupId)
            throw new ConflictException("Phản hồi không thuộc nhóm này.");

        var newStatus = req.Status.ToLowerInvariant();
        if (feedback.Status == "resolved")
            throw new ConflictException("Phản hồi đã được giải quyết, không thể đổi trạng thái.");
        if (feedback.Status == newStatus)
            throw new ConflictException("Phản hồi đang ở trạng thái này rồi.");

        await feedbackRepository.UpdateStatusAsync(feedbackId, newStatus, leaderUserId, req.Note?.Trim(), ct);

        // Báo cho mentor đã gửi phản hồi biết nhóm vừa xử lý.
        await activityLog.LogAsync(new ActivityLogCreateRequest(leaderUserId, "group", "MENTOR_FEEDBACK_STATUS_CHANGED")
        {
            GroupId = groupId,
            EntityId = feedbackId,
            Message = $"Trưởng nhóm cập nhật trạng thái phản hồi của mentor thành {newStatus}.",
            Metadata = new { groupId, feedbackId, req.Note },
            NotifyUserIds = [feedback.MentorId]
        }, ct);
    }

    public async Task UpdateAsync(Guid groupId, Guid feedbackId, Guid mentorUserId, UpdateGroupFeedbackRequest req, CancellationToken ct)
    {
        if (req is null) throw new BadRequestException("Vui lòng gửi dữ liệu phản hồi.");

        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groupAccess.IsMentorAsync(groupId, mentorUserId, ct))
            throw new ForbiddenException("Chỉ mentor mới được thực hiện.");

        var feedback = await feedbackQueries.GetAsync(feedbackId, ct) ?? throw new NotFoundException("Không tìm thấy phản hồi.");
        if (feedback.GroupId != groupId)
            throw new ConflictException("Phản hồi không thuộc nhóm này.");
        if (feedback.MentorId != mentorUserId)
            throw new ForbiddenException("Không thể sửa phản hồi của mentor khác.");
        // Nhóm đã xử lý thì nội dung không được đổi âm thầm; mentor gửi phản hồi mới.
        if (!string.Equals(feedback.Status, "submitted", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Nhóm đã xử lý phản hồi này, hãy gửi phản hồi mới thay vì sửa.");

        var summary = req.Summary is null ? null : req.Summary.Trim();
        if (summary is not null && string.IsNullOrWhiteSpace(summary))
            throw new BadRequestException("Summary không được để trống.");
        if (req.Rating.HasValue && (req.Rating < 1 || req.Rating > 5))
            throw new BadRequestException("Rating phải từ 1 đến 5.");

        var updateModel = new GroupFeedbackUpdateModel(
            req.Category?.Trim(),
            summary,
            req.Details,
            req.Rating,
            req.Blockers,
            req.NextSteps);

        await feedbackRepository.UpdateAsync(feedbackId, updateModel, ct);
    }

    public async Task DeleteAsync(Guid groupId, Guid feedbackId, Guid mentorUserId, CancellationToken ct)
    {
        var group = await groupQueries.GetGroupAsync(groupId, ct) ?? throw new NotFoundException("Không tìm thấy nhóm.");
        if (!await groupAccess.IsMentorAsync(groupId, mentorUserId, ct))
            throw new ForbiddenException("Chỉ mentor mới được thực hiện.");

        var feedback = await feedbackQueries.GetAsync(feedbackId, ct) ?? throw new NotFoundException("Không tìm thấy phản hồi.");
        if (feedback.GroupId != groupId)
            throw new ConflictException("Phản hồi không thuộc nhóm này.");
        if (feedback.MentorId != mentorUserId)
            throw new ForbiddenException("Không thể xóa phản hồi của mentor khác.");
        if (!string.Equals(feedback.Status, "submitted", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Chỉ được xóa phản hồi đang ở trạng thái đã gửi.");

        await feedbackRepository.DeleteAsync(feedbackId, ct);
    }

}
