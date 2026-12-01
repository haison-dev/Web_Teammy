using Teammy.Application.Common.Dtos;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;
using Teammy.Application.Groups.Dtos;

namespace Teammy.Application.Majors.Services;

public sealed class MajorService(
    IMajorReadOnlyQueries queries,
    IMajorWriteRepository repository,
    ISpreadsheetService spreadsheets) : IMajorService
{
    private const string MajorColumn = "Major";

    public async Task<IReadOnlyList<MajorDto>> ListAsync(CancellationToken ct)
        => (await queries.ListAsync(ct)).Select(m => new MajorDto(m.MajorId, m.MajorName)).ToList();

    public async Task<MajorDto> GetAsync(Guid majorId, CancellationToken ct)
    {
        var major = await queries.GetAsync(majorId, ct) ?? throw new NotFoundException("Không tìm thấy chuyên ngành.");
        return new MajorDto(major.MajorId, major.MajorName);
    }

    public Task<Guid> CreateAsync(string name, CancellationToken ct)
        => repository.CreateAsync(name, ct);

    public Task UpdateAsync(Guid majorId, string name, CancellationToken ct)
        => repository.UpdateAsync(majorId, name, ct);

    public Task DeleteAsync(Guid majorId, CancellationToken ct)
        => repository.DeleteAsync(majorId, ct);

    public byte[] BuildTemplate()
        => spreadsheets.CreateTemplate("Majors", [MajorColumn], ["Software Engineering"]);

    public async Task<ImportResultDto> ImportAsync(Stream workbook, CancellationToken ct)
    {
        var errors = new List<ImportErrorDto>();
        var skippedReasons = new List<ImportErrorDto>();
        var total = 0;
        var created = 0;

        foreach (var row in spreadsheets.ReadRows(workbook, MajorColumn))
        {
            var name = row[MajorColumn];
            if (name.Length == 0) continue;
            total++;

            if (await queries.FindMajorIdByNameAsync(name, ct) is not null)
            {
                skippedReasons.Add(new ImportErrorDto(row.Number, $"Chuyên ngành đã tồn tại: {name}"));
                continue;
            }

            try
            {
                await repository.CreateAsync(name, ct);
                created++;
            }
            catch (AppException ex)
            {
                errors.Add(new ImportErrorDto(row.Number, ex.Message));
            }
        }

        return new ImportResultDto(total, created, 0, skippedReasons.Count, errors, skippedReasons);
    }
}
