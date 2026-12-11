using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Api.Controllers.Enrollments;

[ApiController]
[Route("api/Classes/{classId:int}")]
[Authorize(Roles = "Admin,Teacher")]
public class ClassRosterController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IAcademicAccessService _access;

    public ClassRosterController(AppDbContext db, IAcademicAccessService access)
    {
        _db = db;
        _access = access;
    }

    private async Task<IActionResult?> AuthorizeClassAsync(int classId, CancellationToken ct)
    {
        if (!await _db.Classes.AnyAsync(c => c.Id == classId, ct))
            return NotFound(new { message = "Class not found." });

        if (User.IsInRole("Admin"))
            return null;

        var authorized = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
                         && await _access.TeacherHasClassAsync(userId, classId, ct);
        return authorized
            ? null
            : StatusCode(StatusCodes.Status403Forbidden, new { message = "You are not assigned to this class." });
    }
 
    [HttpGet("students")]
    public async Task<IActionResult> Students(int classId, CancellationToken ct)
    {
        if (await AuthorizeClassAsync(classId, ct) is { } denied)
            return denied;

        var students = await _db.StudentEnrollments
            .AsNoTracking()
            .Where(e => e.ClassId == classId && e.IsCurrent && e.Student.IsActive)
            .OrderBy(e => e.Student.Name)
            .Select(e => new
            {
                StudentId = e.StudentId,
                e.Student.Name,
                e.Student.Email,
                e.Student.Age,
                e.Student.Marks,
                e.EnrolledAt
            })
            .ToListAsync(ct);

        return Ok(students);
    }
 
    [HttpGet("subjects")]
    public async Task<IActionResult> Subjects(int classId, CancellationToken ct)
    {
        if (await AuthorizeClassAsync(classId, ct) is { } denied)
            return denied;

        var subjects = await _db.Subjects
            .AsNoTracking()
            .Where(s => s.ClassId == classId && s.IsActive)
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
        var assignments = await _db.TeacherAssignments
            .AsNoTracking()
            .Where(a => subjectIds.Contains(a.SubjectId) && a.Teacher.IsActive)
            .Select(a => new { a.SubjectId, a.TeacherId, a.Teacher.Name })
            .ToListAsync(ct);

        var teachersBySubject = assignments
            .GroupBy(a => a.SubjectId)
            .ToDictionary(g => g.Key, g => g.Select(a => new { a.TeacherId, a.Name }).ToList());

        return Ok(subjects.Select(s => new
        {
            s.Id,
            s.Code,
            s.Name,
            s.Credits,
            Teachers = teachersBySubject.TryGetValue(s.Id, out var list) ? list : []
        }));
    }
}