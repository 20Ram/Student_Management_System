using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using CrudOperation.Application.DTOs.Auth;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Application.Services.Auth;

public sealed class RegistrationOptions
{
    public string[] Departments { get; set; } = [];
}

public sealed class RegistrationCatalogService
{
    private readonly AppDbContext _db;
    private readonly RegistrationOptions _options;

    public RegistrationCatalogService(AppDbContext db, IOptions<RegistrationOptions> options)
    {
        _db = db;
        _options = options.Value;
    }

    public IReadOnlyList<string> Departments => _options.Departments;

    public bool IsValidDepartment(string? department) =>
        !string.IsNullOrWhiteSpace(department) &&
        _options.Departments.Contains(department.Trim(), StringComparer.OrdinalIgnoreCase);

    public async Task<RegistrationCatalogDto> GetCatalogAsync(CancellationToken ct = default)
    {
        var courses = await _db.Courses.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .Select(c => new { c.Id, c.Code, c.Name })
            .ToListAsync(ct);

        var courseIds = courses.Select(c => c.Id).ToList();
        var classes = await _db.Classes.AsNoTracking()
            .Where(c => courseIds.Contains(c.CourseId) && c.IsActive && c.Course.IsActive)
            .OrderBy(c => c.Course.Name).ThenBy(c => c.Semester).ThenBy(c => c.Section)
            .Select(c => new
            {
                c.Id, c.CourseId, c.Semester, c.Section, c.AcademicYear,
                c.Capacity,
                StudentCount = c.StudentEnrollments.Count(e => e.IsCurrent)
            }).ToListAsync(ct);

        var classIds = classes.Select(c => c.Id).ToList();
        var subjects = await _db.Subjects.AsNoTracking()
            .Where(s => classIds.Contains(s.ClassId) && s.IsActive)
            .OrderBy(s => s.Name)
            .Select(s => new { s.Id, s.ClassId, s.Code, s.Name, s.Credits })
            .ToListAsync(ct);

        var subjectsByClass = subjects.GroupBy(s => s.ClassId).ToDictionary(
            g => g.Key,
            g => (IReadOnlyList<RegistrationSubjectDto>)g.Select(s => new RegistrationSubjectDto
            {
                Id = s.Id, Code = s.Code, Name = s.Name, Credits = s.Credits
            }).ToList());

        var classesByCourse = classes.GroupBy(c => c.CourseId).ToDictionary(
            g => g.Key,
            g => (IReadOnlyList<RegistrationClassDto>)g
                .Where(c => c.Capacity is null || c.StudentCount < c.Capacity)
                .Select(c => new RegistrationClassDto
                {
                    Id = c.Id, Semester = c.Semester, Section = c.Section,
                    AcademicYear = c.AcademicYear, StudentCount = c.StudentCount,
                    Capacity = c.Capacity,
                    RemainingSeats = c.Capacity is null ? null : c.Capacity - c.StudentCount,
                    Subjects = subjectsByClass.TryGetValue(c.Id, out var value) ? value : []
                }).ToList());

        return new RegistrationCatalogDto
        {
            Departments = Departments,
            Courses = courses.Select(c => new RegistrationCourseDto
            {
                Id = c.Id, Code = c.Code, Name = c.Name,
                Classes = classesByCourse.TryGetValue(c.Id, out var value) ? value : []
            }).ToList()
        };
    }

    public async Task<(RegistrationCourseDto? Course, List<RegistrationClassDto> Classes)> GetEligibleAsync(int courseId, CancellationToken ct = default)
    {
        var catalog = await GetCatalogAsync(ct);
        var course = catalog.Courses.FirstOrDefault(c => c.Id == courseId);
        return (course, course?.Classes.ToList() ?? []);
    }
}
