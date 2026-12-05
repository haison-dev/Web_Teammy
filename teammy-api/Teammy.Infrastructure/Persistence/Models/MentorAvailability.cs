namespace Teammy.Infrastructure.Persistence.Models;

/// <summary>Một giờ rảnh do mentor đánh dấu (kéo dài đúng 1 giờ kể từ StartUtc).</summary>
public partial class MentorAvailability
{
    public Guid AvailabilityId { get; set; }

    public Guid MentorId { get; set; }

    public DateTime StartUtc { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual User Mentor { get; set; } = null!;
}
