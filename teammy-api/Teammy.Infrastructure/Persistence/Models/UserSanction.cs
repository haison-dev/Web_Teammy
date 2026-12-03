namespace Teammy.Infrastructure.Persistence.Models;

public sealed class UserSanction
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Type { get; set; } = null!;
    public string Reason { get; set; } = null!;
    public Guid ReportId { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public Guid CreatedBy { get; set; }
    public Guid? RevokedBy { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? RevokeReason { get; set; }
}
