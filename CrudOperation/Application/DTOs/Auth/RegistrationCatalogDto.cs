using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Auth;

public sealed class RegistrationCatalogDto
{
    public IReadOnlyList<RegistrationCourseDto> Courses { get; init; } = [];
    public IReadOnlyList<string> Departments { get; init; } = [];
}

public sealed class RegistrationCourseDto
{
    public int Id { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public IReadOnlyList<RegistrationClassDto> Classes { get; init; } = [];
}

public sealed class RegistrationClassDto
{
    public int Id { get; init; }
    public int Semester { get; init; }
    public string Section { get; init; } = string.Empty;
    public string AcademicYear { get; init; } = string.Empty;
    public int StudentCount { get; init; }
    public int? Capacity { get; init; }
    public int? RemainingSeats { get; init; }
    public IReadOnlyList<RegistrationSubjectDto> Subjects { get; init; } = [];
}

public sealed class RegistrationSubjectDto
{
    public int Id { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public int Credits { get; init; }
}
