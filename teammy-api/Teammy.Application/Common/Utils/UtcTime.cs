namespace Teammy.Application.Common.Utils;

/// <summary>
/// Quy ước ngày giờ nhận từ client: giá trị có múi giờ (Z hoặc +07:00) được đổi về UTC;
/// giá trị không có múi giờ được coi là UTC, không phụ thuộc múi giờ của máy chủ.
/// </summary>
public static class UtcTime
{
    public static DateTime ToUtc(DateTime value)
        => value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };

    public static DateTime? ToUtc(DateTime? value)
        => value.HasValue ? ToUtc(value.Value) : null;
}
