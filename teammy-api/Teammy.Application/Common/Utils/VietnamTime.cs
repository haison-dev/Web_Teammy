namespace Teammy.Application.Common.Utils;

/// <summary>Giờ Việt Nam (UTC+7, không đổi giờ theo mùa) dùng cho các mốc ngày do nhà trường công bố.</summary>
public static class VietnamTime
{
    private static readonly TimeSpan Offset = TimeSpan.FromHours(7);

    public static DateTime ToLocal(DateTime utc) => DateTime.SpecifyKind(UtcTime.ToUtc(utc) + Offset, DateTimeKind.Unspecified);

    public static DateOnly DateOf(DateTime utc) => DateOnly.FromDateTime(ToLocal(utc));

    public static DateTime ToUtc(DateOnly date, TimeOnly time)
        => DateTime.SpecifyKind(date.ToDateTime(time) - Offset, DateTimeKind.Utc);
}
