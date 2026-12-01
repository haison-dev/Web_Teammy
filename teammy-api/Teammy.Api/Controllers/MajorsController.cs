using ClosedXML.Excel;
using System.IO;
using System.Linq;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Teammy.Application.Common.Dtos;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Api.Controllers;

[ApiController]
[Route("api/majors")]
public sealed class MajorsController(IMajorReadOnlyQueries queries, IMajorWriteRepository writeRepo) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult> List(CancellationToken ct)
    {
        var majors = await queries.ListAsync(ct);
        var shaped = majors.Select(m => new { majorId = m.MajorId, majorName = m.MajorName }).ToList();
        return Ok(shaped);
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult> GetById([FromRoute] Guid id, CancellationToken ct)
    {
        var m = await queries.GetAsync(id, ct);
        if (!m.HasValue) return NotFound();
        var (majorId, majorName) = m.Value;
        return Ok(new { majorId, majorName });
    }

    [HttpGet("template")]
    [Authorize(Roles = "admin")]
    public IActionResult DownloadTemplate()
    {
        using var wb = new XLWorkbook();
        var ws = wb.AddWorksheet("Majors");
        ws.Cell(1, 1).Value = "Major";
        ws.Cell(2, 1).Value = "Software Engineering";

        using var stream = new MemoryStream();
        wb.SaveAs(stream);
        return File(stream.ToArray(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "MajorsImportTemplate.xlsx");
    }


    public sealed record CreateMajorRequest(string Name);
    public sealed record UpdateMajorRequest(string Name);

    [HttpPost]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult> Create([FromBody] CreateMajorRequest req, CancellationToken ct)
    {
        try
        {
            var id = await writeRepo.CreateAsync(req.Name, ct);
            return CreatedAtAction(nameof(GetById), new { id }, new { id });
        }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
        catch (InvalidOperationException ex) { return Conflict(ex.Message); }
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult> Update([FromRoute] Guid id, [FromBody] UpdateMajorRequest req, CancellationToken ct)
    {
        try
        {
            await writeRepo.UpdateAsync(id, req.Name, ct);
            return NoContent();
        }
        catch (ArgumentException ex) { return BadRequest(ex.Message); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return Conflict(ex.Message); }
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult> Delete([FromRoute] Guid id, CancellationToken ct)
    {
        try
        {
            await writeRepo.DeleteAsync(id, ct);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound(); }
    }

    [HttpPost("import")]
    [Authorize(Roles = "admin")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ImportResultDto>> Import(IFormFile file, CancellationToken ct)
    {
        if (file is null || file.Length == 0)
            return BadRequest("file is required");

        await using var stream = file.OpenReadStream();
        using var wb = new XLWorkbook(stream);
        var ws = wb.Worksheets.FirstOrDefault();
        if (ws is null) return BadRequest("No worksheet found.");

        var header = ReadHeader(ws);
        if (!header.TryGetValue("major", out var majorCol))
            return BadRequest("Columns required: Major");

        var errors = new List<ImportErrorDto>();
        var skippedReasons = new List<ImportErrorDto>();
        var total = 0;
        var created = 0;
        var updated = 0;
        var skipped = 0;

        var lastRow = ws.LastRowUsed()?.RowNumber() ?? 1;
        for (var r = 2; r <= lastRow; r++)
        {
            var majorName = ws.Cell(r, majorCol).GetString().Trim();
            if (string.IsNullOrWhiteSpace(majorName)) continue;
            total++;

            var existing = await queries.FindMajorIdByNameAsync(majorName, ct);
            if (existing.HasValue)
            {
                skipped++;
                skippedReasons.Add(new ImportErrorDto(r, $"Major already exists: {majorName}"));
                continue;
            }

            try
            {
                await writeRepo.CreateAsync(majorName, ct);
                created++;
            }
            catch (Exception ex)
            {
                errors.Add(new ImportErrorDto(r, ex.Message));
            }
        }

        return Ok(new ImportResultDto(total, created, updated, skipped, errors, skippedReasons));
    }

    private static Dictionary<string, int> ReadHeader(IXLWorksheet ws)
    {
        var map = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var headerRow = ws.Row(1);
        foreach (var cell in headerRow.CellsUsed())
        {
            var name = cell.GetString().Trim();
            if (name.Length == 0) continue;
            map[name.ToLowerInvariant()] = cell.Address.ColumnNumber;
        }
        return map;
    }
}
