using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Api.Controllers.Academics;

[ApiController]
[Route("api/my")]
[Authorize]
public class MyAcademicsController : ControllerBase
{
    private readonly AppDbContext _db;

    public MyAcademicsController(AppDbContext db)
    {
        _db = db;
    }

    private bool TryGetUserId(out int userId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);
        
    [HttpGet("academics")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> MyAcademics(CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "User ID claim is missing." });

        var studentMarks = await _db.Students
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => (double?)s.Marks)
            .FirstOrDefaultAsync(ct) ?? 0;

        var current = await _db.StudentEnrollments
            .AsNoTracking()
            .Where(e => e.Student.UserId == userId && e.IsCurrent && e.Class.IsActive)
            .Select(e => new
            {
                e.ClassId,
                CourseId = e.Class.CourseId,
                CourseCode = e.Class.Course.Code,
                CourseName = e.Class.Course.Name,
                e.Class.Semester,
                e.Class.Section,
                e.Class.AcademicYear,
                e.EnrolledAt,
                Classmates = e.Class.StudentEnrollments.Count(x => x.IsCurrent)
            })
            .FirstOrDefaultAsync(ct);

        if (current == null)
        {
            return Ok(new
            {
                enrolled = false,
                marks = studentMarks,
                message = "You are not enrolled in a class yet. Please contact your admin.",
                @class = (object?)null,
                subjects = Array.Empty<object>()
            });
        }

        // Keep the subject query relationally simple. The previous nested
        // collection projection (Teachers = ...ToList()) is not translated
        // consistently by every Pomelo/MySQL version and caused the student
        // academics page to fail with a 500 response in some environments.
        var subjects = await _db.Subjects
            .AsNoTracking()
            .Where(s => s.ClassId == current.ClassId && s.IsActive)
            .OrderBy(s => s.Name)
            .Select(s => new
            {
                s.Id,
                s.Code,
                s.Name,
                s.Credits
            })
            .ToListAsync(ct);

        var subjectIds = subjects.Select(s => s.Id).ToList();
        var teacherRows = await _db.TeacherAssignments
            .AsNoTracking()
            .Where(a => subjectIds.Contains(a.SubjectId) && a.Teacher.IsActive)
            .Select(a => new { a.SubjectId, TeacherName = a.Teacher.Name })
            .ToListAsync(ct);
        var teachersBySubject = teacherRows
            .GroupBy(a => a.SubjectId)
            .ToDictionary(g => g.Key, g => g.Select(a => a.TeacherName).Where(n => n != null).ToArray());

        return Ok(new
        {
            enrolled = true,
            marks = studentMarks,
            @class = current,
            subjects = subjects.Select(s => new
            {
                s.Id,
                s.Code,
                s.Name,
                s.Credits,
                Teachers = teachersBySubject.TryGetValue(s.Id, out var names) ? names : Array.Empty<string>()
            })
        });
    }
 
    [HttpGet("teaching")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> MyTeaching(CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "User ID claim is missing." });

        var list = await _db.TeacherAssignments
            .AsNoTracking()
            .Where(a => a.Teacher.UserId == userId &&
                        a.Subject.IsActive &&
                        a.Subject.Class.IsActive)
            .OrderBy(a => a.Subject.Class.Semester)
            .ThenBy(a => a.Subject.Class.Section)
            .ThenBy(a => a.Subject.Name)
            .Select(a => new
            {
                AssignmentId = a.Id,
                a.SubjectId,
                SubjectCode = a.Subject.Code,
                SubjectName = a.Subject.Name,
                a.Subject.Credits,
                a.Subject.ClassId,
                a.Subject.Class.Semester,
                a.Subject.Class.Section,
                a.Subject.Class.AcademicYear,
                StudentCount = a.Subject.Class.StudentEnrollments.Count(e => e.IsCurrent && e.Student.IsActive)
            })
            .ToListAsync(ct);

        return Ok(list);
    }
}
