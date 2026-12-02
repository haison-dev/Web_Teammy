using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Semesters.Dtos;
namespace Teammy.Application.Semesters.Services;

public sealed class SemesterService(
    ISemesterRepository repo,
    ISemesterReadOnlyQueries queries) : ISemesterService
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

        var ok = await repo.UpdateAsync(id, season, req.Year, req.StartDate, req.EndDate, ct);
        if (!ok) throw new NotFoundException("Không tìm thấy học kỳ.");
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
        if (req.TeamSelfSelectStart > req.TeamSelfSelectEnd)
            throw new BadRequestException("Khoảng thời gian team self-select (lập nhóm) không hợp lệ.");
        if (req.TopicSelfSelectStart > req.TopicSelfSelectEnd)
            throw new BadRequestException("Khoảng thời gian topic self-select (chọn đề tài) không hợp lệ.");
        if (req.DesiredGroupSizeMin <= 0 || req.DesiredGroupSizeMax < req.DesiredGroupSizeMin)
            throw new BadRequestException("Khoảng số lượng thành viên nhóm không hợp lệ.");

        var semester = await queries.GetByIdAsync(id, ct);
        if (semester is null)
            throw new NotFoundException("Không tìm thấy học kỳ.");

        EnsurePolicyDatesInRange(req, semester);

        var ok = await repo.UpsertPolicyAsync(id, req, ct);
        if (!ok) throw new NotFoundException("Không tìm thấy học kỳ.");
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

    private static void EnsurePolicyDatesInRange(SemesterPolicyUpsertRequest req, SemesterDetailDto semester)
    {
        void Check(DateOnly date, string fieldName)
        {
            if (date.Year < semester.Year - 1 || date.Year > semester.Year)
                throw new BadRequestException($"{fieldName} phải nằm trong phạm vi một năm so với năm học kỳ.");

            if (date >= semester.StartDate)
                throw new BadRequestException($"{fieldName} phải trước ngày bắt đầu học kỳ.");
        }

        Check(req.TeamSelfSelectStart, nameof(req.TeamSelfSelectStart));
        Check(req.TeamSelfSelectEnd, nameof(req.TeamSelfSelectEnd));
        Check(req.TeamSuggestStart, nameof(req.TeamSuggestStart));
        Check(req.TopicSelfSelectStart, nameof(req.TopicSelfSelectStart));
        Check(req.TopicSelfSelectEnd, nameof(req.TopicSelfSelectEnd));
        Check(req.TopicSuggestStart, nameof(req.TopicSuggestStart));
    }
}
