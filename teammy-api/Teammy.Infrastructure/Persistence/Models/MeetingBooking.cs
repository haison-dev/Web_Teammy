namespace Teammy.Infrastructure.Persistence.Models;

public partial class MeetingBooking
{
    public Guid BookingId { get; set; }

    public Guid GroupId { get; set; }

    public Guid MentorId { get; set; }

    public DateTime StartUtc { get; set; }

    public DateTime EndUtc { get; set; }

    public string Topic { get; set; } = null!;

    public string Status { get; set; } = null!;

    public string MeetingType { get; set; } = null!;

    public string? Location { get; set; }

    public string? MeetingLink { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public byte[] RowVersion { get; set; } = null!;

    public virtual Group Group { get; set; } = null!;

    public virtual User Mentor { get; set; } = null!;
}
