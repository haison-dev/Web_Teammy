using Teammy.Application.Common.Dtos;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Positions.Dtos;

namespace Teammy.Application.Positions.Services;

public sealed class PositionService(
    IPositionReadOnlyQueries queries,
    IPositionWriteRepository repository,
    IMajorReadOnlyQueries majors,
    ISpreadsheetService spreadsheets) : IPositionService
{
    private const string MajorColumn = "Major";
    private const string PositionColumn = "Position";

    public async Task<IReadOnlyList<PositionDto>> ListByMajorAsync(Guid majorId, CancellationToken ct)
    {
        if (majorId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp majorId.");

        var positions = await queries.ListByMajorAsync(majorId, ct);
        return positions.Select(p => new PositionDto(p.PositionId, p.PositionName, majorId)).ToList();
    }

    public async Task<Guid> CreateAsync(Guid majorId, string positionName, CancellationToken ct)
    {
        await EnsureValidAsync(majorId, positionName, ct);
        return await repository.CreateAsync(majorId, positionName, ct);
    }

    public async Task UpdateAsync(Guid positionId, Guid majorId, string positionName, CancellationToken ct)
    {
        if (positionId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp PositionId.");

        await EnsureValidAsync(majorId, positionName, ct);
        await repository.UpdateAsync(positionId, majorId, positionName, ct);
    }

    public Task DeleteAsync(Guid positionId, CancellationToken ct)
        => repository.DeleteAsync(positionId, ct);

    public byte[] BuildTemplate()
        => spreadsheets.CreateTemplate("Positions",
            [MajorColumn, PositionColumn],
            ["Software Engineering", "Backend Developer"]);

    public async Task<ImportResultDto> ImportAsync(Stream workbook, CancellationToken ct)
    {
        var errors = new List<ImportErrorDto>();
        var skippedReasons = new List<ImportErrorDto>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var total = 0;
        var created = 0;

        foreach (var row in spreadsheets.ReadRows(workbook, MajorColumn, PositionColumn))
        {
            var majorName = row[MajorColumn];
            var positionName = row[PositionColumn];
            if (majorName.Length == 0 && positionName.Length == 0) continue;
            total++;

            if (majorName.Length == 0 || positionName.Length == 0)
            {
                errors.Add(new ImportErrorDto(row.Number, "Vui lòng nhập Major và Position."));
                continue;
            }

            var majorId = await majors.FindMajorIdByNameAsync(majorName, ct);
            if (majorId is null)
            {
                errors.Add(new ImportErrorDto(row.Number, $"Không tìm thấy chuyên ngành: {majorName}"));
                continue;
            }

            if (!seen.Add($"{majorId.Value:N}:{positionName}"))
            {
                errors.Add(new ImportErrorDto(row.Number, $"Vị trí bị trùng trong tệp của chuyên ngành: {majorName}"));
                continue;
            }

            if (await queries.FindPositionIdByNameAsync(majorId.Value, positionName, ct) is not null)
            {
                skippedReasons.Add(new ImportErrorDto(row.Number, $"Vị trí đã tồn tại trong chuyên ngành: {majorName}"));
                continue;
            }

            try
            {
                await repository.CreateAsync(majorId.Value, positionName, ct);
                created++;
            }
            catch (AppException ex)
            {
                errors.Add(new ImportErrorDto(row.Number, ex.Message));
            }
        }

        return new ImportResultDto(total, created, 0, skippedReasons.Count, errors, skippedReasons);
    }

    private async Task EnsureValidAsync(Guid majorId, string positionName, CancellationToken ct)
    {
        if (majorId == Guid.Empty)
            throw new BadRequestException("Vui lòng cung cấp MajorId.");
        if (string.IsNullOrWhiteSpace(positionName))
            throw new BadRequestException("Vui lòng nhập PositionName.");
        if (await majors.GetAsync(majorId, ct) is null)
            throw new BadRequestException("Không tìm thấy chuyên ngành.");
    }
}
