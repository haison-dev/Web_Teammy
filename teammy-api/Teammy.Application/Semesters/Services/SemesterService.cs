using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;
namespace Teammy.Application.Semesters.Services;

public sealed class SemesterService(
    ISemesterRepository repo,
    ISemesterReadOnlyQueries queries,
    IUnitOfWork unitOfWork) : ISemesterService
{
    public async Task<Guid> CreateAsync(SemesterUpsertRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Season))
            throw new BadRequestException("Vui lòng nhập Season.");

        if (req.StartDate > req.EndDate)
            throw new BadRequestException("StartDate phải trước EndDate.");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (req.EndDate < today)
            throw new ConflictException("Không thể tạo ngày học kỳ trong quá khứ.");
        if (req.Year < today.Year)
            throw new ConflictException("Năm học kỳ không được ở quá khứ.");
        ValidateSemesterYear(req.Year, req.StartDate, req.EndDate);

        var season = NormalizeSeason(req.Season);
        await EnsureSemesterConstraintsAsync(season, req.Year, null, ct);

        return await repo.CreateAsync(season, req.Year, req.StartDate, req.EndDate, ct);
    }

    public async Task UpdateAsync(Guid id, SemesterUpsertRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Season))
            throw new BadRequestException("Vui lòng nhập Season.");

        if (req.StartDate > req.EndDate)
            throw new BadRequestException("StartDate phải trước hoặc bằng EndDate.");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (req.EndDate < today)
            throw new ConflictException("Không thể tạo ngày học kỳ trong quá khứ.");
        if (req.Year < today.Year)
            throw new ConflictException("Năm học kỳ không được ở quá khứ.");
        ValidateSemesterYear(req.Year, req.StartDate, req.EndDate);

        var season = NormalizeSeason(req.Season);
        await EnsureSemesterConstraintsAsync(season, req.Year, id, ct);

        await unitOfWork.ExecuteAsync(async () =>
        {
            var current = await GetLockedSemesterAsync(id, ct);
            if ((current.StartDate != req.StartDate || current.Year != req.Year) && current.Policy is { } policy)
                EnsurePolicyDatesInRange(req.Year, req.StartDate,
                    (policy.TeamSelfSelectStart, nameof(policy.TeamSelfSelectStart)),
                    (policy.TeamSelfSelectEnd, nameof(policy.TeamSelfSelectEnd)),
                    (policy.TeamSuggestStart, nameof(policy.TeamSuggestStart)),
                    (policy.TopicSelfSelectStart, nameof(policy.TopicSelfSelectStart)),
                    (policy.TopicSelfSelectEnd, nameof(policy.TopicSelfSelectEnd)),
                    (policy.TopicSuggestStart, nameof(policy.TopicSuggestStart)));

            if (!await repo.UpdateAsync(id, season, req.Year, req.StartDate, req.EndDate, ct))
                throw new NotFoundException("Không tìm thấy học kỳ.");
        }, ct);
    }

    public Task<IReadOnlyList<SemesterSummaryDto>> GetSemestersAsync(CancellationToken ct)
        => queries.ListAsync(ct);

    public async Task<SemesterDetailDto> GetSemesterAsync(Guid id, CancellationToken ct)
        => await queries.GetByIdAsync(id, ct) ?? throw new NotFoundException("Không tìm thấy học kỳ.");

    public async Task<SemesterDetailDto> GetActiveSemesterAsync(CancellationToken ct)
        => await queries.GetActiveAsync(ct) ?? throw new NotFoundException("Hiện không có học kỳ đang hoạt động.");

    public async Task<SemesterPolicyDto> GetPolicyAsync(Guid id, CancellationToken ct)
        => await queries.GetPolicyAsync(id, ct) ?? throw new NotFoundException("Không tìm thấy quy định của học kỳ.");

    public async Task UpsertPolicyAsync(Guid id, SemesterPolicyUpsertRequest req, CancellationToken ct)
    {
        if (req.MaxGroupsPerMentor.HasValue)
            EnsureMentorLimit(req.MaxGroupsPerMentor.Value);
        if (req.TeamSelfSelectStart > req.TeamSelfSelectEnd)
            throw new BadRequestException("TeamSelfSelectEnd phải bằng hoặc sau ngày bắt đầu tự lập nhóm.");
        if (req.TeamSelfSelectEnd >= req.TeamSuggestStart)
            throw new BadRequestException("TeamSuggestStart phải sau ngày kết thúc tự lập nhóm.");
        if (req.TeamSuggestStart > req.TopicSelfSelectStart)
            throw new BadRequestException("TopicSelfSelectStart phải bằng hoặc sau ngày bắt đầu gợi ý nhóm.");
        if (req.TopicSelfSelectStart > req.TopicSelfSelectEnd)
            throw new BadRequestException("TopicSelfSelectEnd phải bằng hoặc sau ngày bắt đầu tự chọn đề tài.");
        if (req.TopicSelfSelectEnd >= req.TopicSuggestStart)
            throw new BadRequestException("TopicSuggestStart phải sau ngày kết thúc tự chọn đề tài.");
        if (req.DesiredGroupSizeMin <= 0 || req.DesiredGroupSizeMax < req.DesiredGroupSizeMin)
            throw new BadRequestException("Khoảng số lượng thành viên nhóm không hợp lệ.");

        await unitOfWork.ExecuteAsync(async () =>
        {
            var semester = await GetLockedSemesterAsync(id, ct);
            EnsurePolicyDatesInRange(semester.Year, semester.StartDate,
                (req.TeamSelfSelectStart, nameof(req.TeamSelfSelectStart)),
                (req.TeamSelfSelectEnd, nameof(req.TeamSelfSelectEnd)),
                (req.TeamSuggestStart, nameof(req.TeamSuggestStart)),
                (req.TopicSelfSelectStart, nameof(req.TopicSelfSelectStart)),
                (req.TopicSelfSelectEnd, nameof(req.TopicSelfSelectEnd)),
                (req.TopicSuggestStart, nameof(req.TopicSuggestStart)));

            if (!await repo.UpsertPolicyAsync(id, req, ct))
                throw new NotFoundException("Không tìm thấy học kỳ.");
        }, ct);
    }

    public async Task SetMentorLimitAsync(Guid id, int maxGroupsPerMentor, CancellationToken ct)
    {
        EnsureMentorLimit(maxGroupsPerMentor);
        if (!await repo.SetMentorLimitAsync(id, maxGroupsPerMentor, ct))
            throw new NotFoundException("Không tìm thấy quy định của học kỳ.");
    }

    private static void EnsureMentorLimit(int maxGroupsPerMentor)
    {
        if (maxGroupsPerMentor <= 0)
            throw new BadRequestException("Giới hạn số nhóm của mentor phải lớn hơn 0.");
    }

    public async Task ActivateAsync(Guid id, CancellationToken ct)
    {
        var policy = await queries.GetPolicyAsync(id, ct);
        if (policy is null)
            throw new ConflictException("Phải tạo quy định học kỳ trước khi kích hoạt.");

        var ok = await repo.ActivateAsync(id, ct);
        if (!ok) throw new NotFoundException("Không tìm thấy học kỳ.");
    }

    private async Task EnsureSemesterConstraintsAsync(string season, int year, Guid? excludeId, CancellationToken ct)
    {
        if (await queries.ExistsAsync(season, year, excludeId, ct))
            throw new ConflictException("Đã tồn tại học kỳ cùng mùa và năm.");

        var total = await queries.CountByYearAsync(year, ct);
        if (excludeId.HasValue)
        {
            var existing = await queries.GetByIdAsync(excludeId.Value, ct);
            if (existing != null && existing.Year == year)
                total--;
        }

        if (total >= 3)
            throw new ConflictException("Mỗi năm chỉ có tối đa 3 học kỳ.");
    }

    private static string NormalizeSeason(string season)
        => season.Trim().ToUpperInvariant();

    private static void ValidateSemesterYear(int year, DateOnly start, DateOnly end)
    {
        if (start.Year != year || end.Year != year)
            throw new BadRequestException("StartDate và EndDate phải phù hợp với năm học kỳ.");
    }

    private async Task<SemesterDetailDto> GetLockedSemesterAsync(Guid semesterId, CancellationToken ct)
    {
        if (!await repo.LockAsync(semesterId, ct))
            throw new NotFoundException("Không tìm thấy học kỳ.");

        return await GetSemesterAsync(semesterId, ct);
    }

    private static void EnsurePolicyDatesInRange(int year, DateOnly startDate, params (DateOnly Date, string Field)[] dates)
    {
        foreach (var (date, fieldName) in dates)
        {
            if (date.Year < year - 1 || date.Year > year)
                throw new BadRequestException($"{fieldName} phải thuộc năm học kỳ hoặc năm liền trước.");
            if (date >= startDate)
                throw new BadRequestException($"{fieldName} phải trước ngày bắt đầu học kỳ.");
        }
    }
}
