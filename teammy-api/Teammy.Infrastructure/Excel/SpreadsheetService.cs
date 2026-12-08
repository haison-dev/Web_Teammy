using ClosedXML.Excel;
using Teammy.Application.Common.Exceptions;
using Teammy.Application.Common.Interfaces;

namespace Teammy.Infrastructure.Excel;

public sealed class SpreadsheetService : ISpreadsheetService
{
    public byte[] CreateTemplate(string sheetName, IReadOnlyList<string> headers, IReadOnlyList<string> example)
        => CreateSheet(sheetName, headers, [example]);

    public byte[] CreateSheet(string sheetName, IReadOnlyList<string> headers, IReadOnlyList<IReadOnlyList<string>> rows)
    {
        using var workbook = new XLWorkbook();
        var sheet = workbook.AddWorksheet(sheetName);
        for (var i = 0; i < headers.Count; i++)
            sheet.Cell(1, i + 1).Value = headers[i];
        for (var row = 0; row < rows.Count; row++)
        {
            for (var column = 0; column < rows[row].Count; column++)
                sheet.Cell(row + 2, column + 1).Value = rows[row][column];
        }

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    public IReadOnlyList<SpreadsheetRow> ReadRows(Stream content, params string[] requiredColumns)
    {
        using var workbook = Open(content);
        var sheet = workbook.Worksheets.FirstOrDefault()
            ?? throw new BadRequestException("Tệp không có trang tính nào.");

        var columns = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        foreach (var cell in sheet.Row(1).CellsUsed())
        {
            var name = cell.GetString().Trim();
            if (name.Length > 0)
                columns[name] = cell.Address.ColumnNumber;
        }

        if (requiredColumns.Any(required => !columns.ContainsKey(required)))
            throw new BadRequestException($"Tệp phải có các cột: {string.Join(", ", requiredColumns)}");

        var lastRow = sheet.LastRowUsed()?.RowNumber() ?? 1;
        var rows = new List<SpreadsheetRow>();
        for (var number = 2; number <= lastRow; number++)
        {
            var cells = columns.ToDictionary(column => column.Key,
                column => ReadCell(sheet.Cell(number, column.Value)), StringComparer.OrdinalIgnoreCase);
            if (cells.Values.Any(cell => cell.Text.Length > 0))
                rows.Add(new SpreadsheetRow(number, cells));
        }
        return rows;
    }

    private static SpreadsheetCell ReadCell(IXLCell cell)
        => new(cell.GetString().Trim(), cell.DataType == XLDataType.DateTime ? cell.GetDateTime() : null,
            cell.DataType == XLDataType.Number ? cell.GetDouble() : null);

    private static XLWorkbook Open(Stream content)
    {
        try
        {
            return new XLWorkbook(content);
        }
        catch (Exception)
        {
            throw new BadRequestException("Tệp không phải là bảng tính Excel hợp lệ.");
        }
    }
}
