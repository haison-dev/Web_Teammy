namespace Teammy.Infrastructure.Persistence.Models;

public sealed class BannedTerm
{
    public Guid Id { get; set; }
    public string Term { get; set; } = null!;
    public string Language { get; set; } = null!;
    public string Severity { get; set; } = null!;
    public bool IsActive { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
}
