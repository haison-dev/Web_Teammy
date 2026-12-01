using Teammy.Application.Common.Exceptions;
using System.Text.Json;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Users.Dtos;

namespace Teammy.Application.Users.Services;

public sealed class UserProfileService(
    IUserReadOnlyQueries read,
    IUserWriteRepository write,
    IPositionReadOnlyQueries positions,
    IGroupRepository groupRepository,
    IGroupReadOnlyQueries groups,
    IStudentSemesterReadOnlyQueries studentSemesters,
    IUnitOfWork unitOfWork) : IUserProfileService
{
    /// <summary>
    /// Sinh viên có thể mời. Học kỳ lấy theo thứ tự: từ yêu cầu, từ nhóm được chỉ định,
    /// rồi đến học kỳ hiện tại của người gọi.
    /// </summary>
    public async Task<IReadOnlyList<UserSearchDto>> SearchInvitableAsync(
        Guid currentUserId, string? email, Guid? groupId, Guid? semesterId, Guid? majorId, int? limit, bool onlyFree, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(email))
            throw new BadRequestException("Vui lòng nhập email cần tìm.");

        if (!semesterId.HasValue && groupId.HasValue)
        {
            var group = await groups.GetGroupAsync(groupId.Value, ct)
                ?? throw new NotFoundException("Không tìm thấy nhóm.");
            semesterId = group.SemesterId;
            majorId ??= group.MajorId;
        }

        semesterId ??= await studentSemesters.GetCurrentSemesterIdAsync(currentUserId, ct)
            ?? throw new ConflictException("Bạn chưa thuộc học kỳ hiện tại nào.");

        var users = await read.SearchInvitableAsync(
            email, semesterId.Value, majorId, requireStudentRole: true, limit: limit ?? 20, ct);

        return onlyFree ? users.Where(x => !x.HasGroupInSemester).ToList() : users;
    }

    public async Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken ct)
    {
        var profile = await read.GetProfileAsync(userId, ct);
        return profile ?? throw new NotFoundException("Không tìm thấy người dùng.");
    }

    public async Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateUserProfileRequest request, CancellationToken ct)
    {
        if (request is null) throw new BadRequestException("Vui lòng gửi dữ liệu yêu cầu.");
        if (string.IsNullOrWhiteSpace(request.DisplayName))
            throw new BadRequestException("Vui lòng nhập DisplayName.");

        var current = await read.GetProfileAsync(userId, ct) ?? throw new NotFoundException("Không tìm thấy người dùng.");

        var skillsJson = NormalizeJson(request.Skills);

        var normalizedGender = request.Gender is null
            ? null
            : request.Gender.Trim().ToLowerInvariant();

        // Kiểm tra vị trí mong muốn trước khi ghi để không lưu hồ sơ dở dang.
        if (request.DesiredPositionId.HasValue)
        {
            if (!current.MajorId.HasValue)
                throw new BadRequestException("Phải có chuyên ngành trước khi chọn vị trí mong muốn.");

            var allowed = await positions.ListByMajorAsync(current.MajorId.Value, ct);
            if (!allowed.Any(x => x.PositionId == request.DesiredPositionId.Value))
                throw new BadRequestException("Vị trí mong muốn không thuộc chuyên ngành của người dùng.");
        }

        await unitOfWork.ExecuteAsync(async () =>
        {
            await write.UpdateProfileAsync(
                userId,
                request.DisplayName.Trim(),
                request.Phone?.Trim(),
                current.StudentCode,
                normalizedGender,
                current.MajorId,
                skillsJson,
                request.SkillsCompleted,
                NormalizePortfolio(request.PortfolioUrl),
                ct);
            await write.UpdateDesiredPositionAsync(userId, request.DesiredPositionId, ct);
            await groupRepository.RefreshSkillsForMemberAsync(userId, ct);
        }, ct);

        return await GetProfileAsync(userId, ct);
    }

    private static string? NormalizeJson(JsonElement? element)
    {
        if (!element.HasValue) return null;
        var value = element.Value;
        if (value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
            return null;
        return JsonSerializer.Serialize(value);
    }

    private static string? NormalizePortfolio(string? raw)
        => string.IsNullOrWhiteSpace(raw) ? null : raw.Trim();
}
