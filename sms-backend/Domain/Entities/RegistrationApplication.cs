namespace CrudOperation.Domain.Entities;

public sealed class RegistrationApplication
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;
    public int? ClassId { get; set; }
    public Class? Class { get; set; }
    public string Status { get; set; } = "PendingVerification";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? VerifiedAtUtc { get; set; }
    public DateTime? PlacedAtUtc { get; set; }
}
