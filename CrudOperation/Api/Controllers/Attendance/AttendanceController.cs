using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

using CrudOperation.Application.DTOs.Attendance;
using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Api.Controllers.Attendance;

[ApiController]
[Route("api/attendance")]
[Authorize]
public class AttendanceController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IAcademicAccessService _access;
    private readonly IInstitutionClock _clock;

    public AttendanceController(AppDbContext db, IAcademicAccessService access, IInstitutionClock clock)
    {
        _db = db;
        _access = access;
        _clock = clock;
    }

    private bool TryGetUserId(out int userId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private async Task<bool> CanAccessClassAsync(int classId, CancellationToken ct)
    {
        if (User.IsInRole("Admin"))
            return await _db.Classes.AnyAsync(c => c.Id == classId && c.IsActive, ct);

        return User.IsInRole("Teacher") &&
            TryGetUserId(out var userId) &&
            await _db.Classes.AnyAsync(c => c.Id == classId && c.IsActive, ct) &&
            await _access.TeacherHasClassAsync(userId, classId, ct);
    }

    [HttpGet("class/{classId:int}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> ClassAttendance(
        int classId,
        [FromQuery] DateOnly date,
        CancellationToken ct)
    {
        if (date == default || date > _clock.Today)
            return BadRequest(new { message = "A valid attendance date no later than today is required." });
        if (!await CanAccessClassAsync(classId, ct))
            return NotFound(new { message = "Class not found." });

        var students = await _db.StudentEnrollments
            .AsNoTracking()
            .Where(e => e.ClassId == classId && e.IsCurrent && e.Student.IsActive)
            .OrderBy(e => e.Student.Name)
            .Select(e => new
            {
                e.StudentId,
                e.Student.Name,
                e.Student.Email
            })
            .ToListAsync(ct);

        var attendance = await _db.AttendanceRecords
            .AsNoTracking()
            .Where(r => r.ClassId == classId && r.AttendanceDate == date)
            .ToDictionaryAsync(r => r.StudentId, r => r.IsPresent, ct);

        return Ok(students.Select(s => new
        {
            s.StudentId,
            s.Name,
            s.Email,
            IsPresent = attendance.TryGetValue(s.StudentId, out var present) ? (bool?)present : null
        }));
    }

    [HttpPut("class/{classId:int}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> RecordClassAttendance(
        int classId,
        [FromBody] RecordAttendanceDto dto,
        CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "User ID claim is missing." });
        if (dto.AttendanceDate == default ||
            dto.AttendanceDate > _clock.Today)
            return BadRequest(new { message = "Attendance date must be no later than today." });
        if (dto.Records.Count == 0)
            return BadRequest(new { message = "At least one student is required." });
        if (dto.Records.Select(r => r.StudentId).Distinct().Count() != dto.Records.Count)
            return BadRequest(new { message = "Each student may appear only once in a submission." });
        if (!await CanAccessClassAsync(classId, ct))
            return NotFound(new { message = "Class not found." });

        var studentIds = dto.Records.Select(r => r.StudentId).ToList();
        var enrolledIds = await _db.StudentEnrollments
            .Where(e => e.ClassId == classId && e.IsCurrent &&
                e.Student.IsActive && studentIds.Contains(e.StudentId))
            .Select(e => e.StudentId)
            .ToListAsync(ct);
        if (enrolledIds.Count != studentIds.Count)
            return BadRequest(new { message = "Attendance can only be recorded for current students in this class." });

        var existing = await _db.AttendanceRecords
            .Where(r => r.ClassId == classId &&
                r.AttendanceDate == dto.AttendanceDate &&
                studentIds.Contains(r.StudentId))
            .ToDictionaryAsync(r => r.StudentId, ct);
        foreach (var mark in dto.Records)
        {
            if (existing.TryGetValue(mark.StudentId, out var record))
            {
                record.IsPresent = mark.IsPresent;
                record.RecordedByUserId = userId;
                record.RecordedAtUtc = DateTime.UtcNow;
            }
            else
            {
                _db.AttendanceRecords.Add(new AttendanceRecord
                {
                    StudentId = mark.StudentId,
                    ClassId = classId,
                    AttendanceDate = dto.AttendanceDate,
                    IsPresent = mark.IsPresent,
                    RecordedByUserId = userId
                });
            }
        }

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return Conflict(new { message = "Attendance changed concurrently. Reload the class and try again." });
        }

        return Ok(new { message = "Attendance saved.", count = dto.Records.Count });
    }

    [HttpGet("mine")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> MyAttendance(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "User ID claim is missing." });
        if (from.HasValue != to.HasValue)
            return BadRequest(new { message = "Provide a valid date range of at most 367 days, ending no later than today." });
        if (from.HasValue)
        {
            var start = from.Value;
            var end = to!.Value;
            if (start > end || end > _clock.Today ||
                end.DayNumber - start.DayNumber > 366)
                return BadRequest(new { message = "Provide a valid date range of at most 367 days, ending no later than today." });
        }

        var studentId = await _db.Students
            .Where(s => s.UserId == userId && s.IsActive)
            .Select(s => (int?)s.Id)
            .SingleOrDefaultAsync(ct);
        if (studentId == null)
            return NotFound(new { message = "Student record not found." });

        var query = _db.AttendanceRecords.AsNoTracking().Where(r => r.StudentId == studentId);
        if (from.HasValue)
            query = query.Where(r => r.AttendanceDate >= from.Value && r.AttendanceDate <= to.GetValueOrDefault());

        var records = await query
            .OrderByDescending(r => r.AttendanceDate)
            .Select(r => new
            {
                r.AttendanceDate,
                r.IsPresent,
                r.ClassId,
                CourseName = r.Class.Course.Name,
                r.Class.Semester,
                r.Class.Section
            })
            .ToListAsync(ct);
        var total = records.Count;
        var present = records.Count(r => r.IsPresent);
        return Ok(new
        {
            total,
            present,
            percentage = total == 0 ? 0 : Math.Round(100d * present / total, 2),
            records
        });
    }
}
