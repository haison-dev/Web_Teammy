namespace Teammy.Application.Activity.Dtos;

public sealed record ActivityLogCreateRequest(
    Guid ActorId,
    string EntityType,
    string Action)
{
    public Guid? GroupId { get; init; }
    public Guid? EntityId { get; init; }
    public Guid? TargetUserId { get; init; }
    public string? Message { get; init; }
    public object? Metadata { get; init; }
    public string Status { get; init; } = "success";
    public string? Platform { get; init; }
    public string Severity { get; init; } = "info";
    /// <summary>Gửi thêm lên chuông của mọi thành viên và mentor trong nhóm (trừ người thực hiện).</summary>
    public bool NotifyGroup { get; init; }
    /// <summary>Gửi lên chuông của đúng những người này (bỏ qua người thực hiện); ưu tiên hơn NotifyGroup.</summary>
    public IReadOnlyCollection<Guid>? NotifyUserIds { get; init; }
}
