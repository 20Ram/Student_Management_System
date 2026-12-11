using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

using CrudOperation.Application.DTOs.Auth;
using CrudOperation.Application.Services.Auth;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Api.Controllers.Auth;

[ApiController]
[Route("api/registration")]
public sealed class RegistrationController : ControllerBase
{
    private readonly RegistrationCatalogService _catalog;
    private readonly AppDbContext _db;

    public RegistrationController(RegistrationCatalogService catalog, AppDbContext db)
    {
        _catalog = catalog;
        _db = db;
    }

    [HttpGet("catalog")]
    [AllowAnonymous]
    public async Task<ActionResult<RegistrationCatalogDto>> Catalog(CancellationToken ct) =>
        Ok(await _catalog.GetCatalogAsync(ct));

    [HttpGet("pending")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Pending(CancellationToken ct) =>
        Ok(await _db.RegistrationApplications.AsNoTracking()
            .Where(a => a.Status == "PendingPlacement")
            .OrderBy(a => a.CreatedAtUtc)
            .Select(a => new
            {
                a.Id, a.UserId, Name = a.User.Name, Email = a.User.Email,
                a.CourseId, CourseName = a.Course.Name, a.ClassId, a.Status,
                a.CreatedAtUtc
            }).ToListAsync(ct));

    [HttpPost("pending/{id:int}/place")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Place(int id, [FromBody] EnrollRegistrationDto dto, CancellationToken ct)
    {
        await using var transaction = _db.Database.IsRelational()
            ? await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct)
            : null;
        var application = await _db.RegistrationApplications
            .Include(a => a.User)
            .Include(a => a.Course)
            .FirstOrDefaultAsync(a => a.Id == id && a.Status == "PendingPlacement", ct);
        if (application == null)
            return NotFound(new { message = "Pending registration not found." });

        var cls = await _db.Classes.FirstOrDefaultAsync(c => c.Id == dto.ClassId && c.IsActive && c.CourseId == application.CourseId, ct);
        if (cls == null)
            return BadRequest(new { message = "Choose an active class from the selected program." });

        var student = await _db.Students.SingleAsync(s => s.UserId == application.UserId, ct);
        var count = await _db.StudentEnrollments.CountAsync(e => e.ClassId == cls.Id && e.IsCurrent, ct);
        if (cls.Capacity.HasValue && count >= cls.Capacity.Value)
            return Conflict(new { message = "That class is full." });

        var current = await _db.StudentEnrollments.FirstOrDefaultAsync(e => e.StudentId == student.Id && e.IsCurrent, ct);
        if (current != null)
            return Conflict(new { message = "The student already has a current enrollment." });

        _db.StudentEnrollments.Add(new StudentEnrollment
        {
            StudentId = student.Id,
            ClassId = cls.Id,
            IsCurrent = true,
            CurrentEnrollmentKey = student.Id.ToString()
        });
        application.ClassId = cls.Id;
        application.Status = "Enrolled";
        application.PlacedAtUtc = DateTime.UtcNow;
        _db.AuditLogs.Add(new AuditLog
        {
            UserEmail = User.FindFirstValue(ClaimTypes.Email) ?? "System",
            Action = "REGISTRATION_PLACED",
            Details = $"Placed {student.Email} in class {cls.Id}."
        });
        await _db.SaveChangesAsync(ct);
        if (transaction != null) await transaction.CommitAsync(ct);
        return Ok(new { message = "Student placed successfully." });
    }
}

public sealed class EnrollRegistrationDto
{
    public int ClassId { get; set; }
}
