using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Topics.Dtos;

namespace Teammy.Application.Topics.Services;

public sealed class TopicService(
    ITopicReadOnlyQueries read,
    ITopicWriteRepository write,
    ITopicImportService importer,
    IMentorLookupService mentorLookup,
    ITopicMentorService topicMentors,
    IUnitOfWork unitOfWork) : ITopicService
{
    public Task<IReadOnlyList<TopicListItemDto>> GetAllAsync(
        string? q,
        Guid? semesterId,
        string? status,
        Guid? majorId,
        string? ownedBy,
        Guid currentUserId,
        CancellationToken ct)
        => read.GetAllAsync(q, semesterId, status, majorId, ResolveOwner(ownedBy, currentUserId), ct);

    public async Task<TopicDetailDto> GetByIdAsync(Guid id, CancellationToken ct)
        => await read.GetByIdAsync(id, ct) ?? throw new NotFoundException("Không tìm thấy đề tài.");

    public async Task<Guid> CreateAsync(Guid currentUserId, CreateTopicRequest req, CancellationToken ct)
    {
        if (req.MentorEmails is null || !req.MentorEmails.Any(e => !string.IsNullOrWhiteSpace(e)))
            throw new BadRequestException("Cần ít nhất một email mentor.");

        // Tra mentor trước khi ghi để email sai không để lại đề tài thiếu mentor.
        var mentorIds = await ResolveMentorIdsAsync(req.MentorEmails, ct);

        return await unitOfWork.ExecuteAsync(async () =>
        {
            var topicId = await write.CreateAsync(req, currentUserId, ct);
            await topicMentors.ReplaceMentorsAsync(topicId, mentorIds, ct);
            return topicId;
        }, ct);
    }

    public async Task UpdateAsync(Guid id, UpdateTopicRequest req, CancellationToken ct)
    {
        var mentorIds = req.MentorEmails is null ? null : await ResolveMentorIdsAsync(req.MentorEmails, ct);

        await unitOfWork.ExecuteAsync(async () =>
        {
            await write.UpdateAsync(id, req, ct);
            if (mentorIds is not null)
                await topicMentors.ReplaceMentorsAsync(id, mentorIds, ct);
        }, ct);
    }

    public Task DeleteAsync(Guid id, CancellationToken ct)
        => write.DeleteAsync(id, ct);

    public Task<byte[]> BuildTemplateAsync(CancellationToken ct)
        => importer.BuildTemplateAsync(ct);

    public Task<TopicImportResult> ImportAsync(Guid currentUserId, Stream package, string fileName, CancellationToken ct)
    {
        if (!string.Equals(Path.GetExtension(fileName), ".zip", StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Vui lòng tải lên gói .zip gồm Topics.xlsx và các tệp mô tả đề tài.");

        return importer.ImportAsync(package, currentUserId, ct);
    }

    public Task<TopicImportValidationResult> ValidateImportAsync(TopicImportValidationRequest? request, CancellationToken ct)
    {
        if (request is null)
            throw new BadRequestException("Vui lòng gửi danh sách dòng dữ liệu (Rows).");

        return importer.ValidateRowsAsync(request.Rows ?? [], ct);
    }

    private async Task<List<Guid>> ResolveMentorIdsAsync(IEnumerable<string> emails, CancellationToken ct)
    {
        var mentorIds = new List<Guid>();
        foreach (var email in emails.Where(e => !string.IsNullOrWhiteSpace(e)))
            mentorIds.Add(await mentorLookup.GetMentorIdByEmailAsync(email, ct));
        return mentorIds;
    }

    // "me": đề tài mà người gọi là mentor phụ trách. Đề tài do moderator tạo nên không lọc theo người tạo.
    private static Guid? ResolveOwner(string? ownedBy, Guid currentUserId)
        => ownedBy?.Trim().ToLowerInvariant() switch
        {
            null or "" or "all" => null,
            "me" => currentUserId,
            _ => throw new BadRequestException("ownedBy phải là 'me', 'all' hoặc để trống.")
        };
}
