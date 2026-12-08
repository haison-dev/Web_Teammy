namespace Teammy.Application.Common.Interfaces;

/// <summary>Đọc và ghi tệp Excel một trang tính dùng cho các màn hình import.</summary>
public interface ISpreadsheetService
{
    /// <summary>Tạo tệp mẫu gồm dòng tiêu đề và một dòng ví dụ.</summary>
    byte[] CreateTemplate(string sheetName, IReadOnlyList<string> headers, IReadOnlyList<string> example);

    byte[] CreateSheet(string sheetName, IReadOnlyList<string> headers, IReadOnlyList<IReadOnlyList<string>> rows);

    /// <summary>
    /// Đọc trang tính đầu tiên. Báo lỗi cho người dùng khi tệp không phải bảng tính hoặc dòng tiêu đề
    /// thiếu một cột trong <paramref name="requiredColumns"/>.
    /// </summary>
    IReadOnlyList<SpreadsheetRow> ReadRows(Stream content, params string[] requiredColumns);
}

public readonly record struct SpreadsheetCell(string Text, DateTime? DateTime, double? Number);

/// <summary>Một dòng dữ liệu. Lấy ô theo tên cột, không phân biệt hoa thường.</summary>
public sealed class SpreadsheetRow(int number, IReadOnlyDictionary<string, SpreadsheetCell> cells)
{
    public int Number { get; } = number;

    /// <summary>Nội dung ô đã bỏ khoảng trắng thừa, hoặc chuỗi rỗng nếu không có cột đó.</summary>
    public string this[string column] => cells.GetValueOrDefault(column).Text ?? string.Empty;

    public DateTime? GetDateTime(string column) => cells.GetValueOrDefault(column).DateTime;

    public double? GetNumber(string column) => cells.GetValueOrDefault(column).Number;
}
