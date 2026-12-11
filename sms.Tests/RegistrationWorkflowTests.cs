using System.Threading;
using System.Threading.Tasks;
using System.Linq;
using Xunit;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Text.Json;

using CrudOperation.Api.Controllers.Auth;
using CrudOperation.Application.DTOs.Auth;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Auth;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Tests;

public sealed class RegistrationWorkflowTests
{
    [Fact]
    public async Task Catalog_excludes_full_classes_and_exposes_class_subjects()
    {
        await using var db = CreateDb(nameof(Catalog_excludes_full_classes_and_exposes_class_subjects));
        var course = new Course { Code = "CS", Name = "Computer Science", DurationYears = 4 };
        var available = new Class { Course = course, Semester = 1, Section = "A", AcademicYear = "2026", Capacity = 2 };
        var full = new Class { Course = course, Semester = 1, Section = "B", AcademicYear = "2026", Capacity = 1 };
        db.Courses.Add(course);
        db.Classes.AddRange(available, full);
        db.Subjects.Add(new Subject { Class = available, Code = "CS101", Name = "Foundations", Credits = 3 });
        db.Users.Add(new User { Name = "Existing", Email = "existing@test.local", Roll = "Student" });
        await db.SaveChangesAsync();
        var existingStudent = new Student { UserId = db.Users.Single().Id, Name = "Existing", Email = "existing@test.local" };
        db.Students.Add(existingStudent);
        await db.SaveChangesAsync();
        db.StudentEnrollments.Add(new StudentEnrollment { StudentId = existingStudent.Id, ClassId = full.Id, IsCurrent = true });
        await db.SaveChangesAsync();

        var service = new RegistrationCatalogService(db, Options.Create(new RegistrationOptions { Departments = ["Physics"] }));
        var result = await service.GetCatalogAsync();

        var listedCourse = Assert.Single(result.Courses);
        var listedClass = Assert.Single(listedCourse.Classes);
        Assert.Equal(available.Id, listedClass.Id);
        Assert.Equal(2, listedClass.RemainingSeats);
        Assert.Equal("Foundations", Assert.Single(listedClass.Subjects).Name);
    }

    [Fact]
    public async Task Registration_requires_class_choice_when_multiple_classes_match()
    {
        await using var db = CreateDb(nameof(Registration_requires_class_choice_when_multiple_classes_match));
        var course = new Course { Code = "BUS", Name = "Business", DurationYears = 3 };
        db.Courses.Add(course);
        db.Classes.AddRange(
            new Class { Course = course, Semester = 1, Section = "A", AcademicYear = "2026" },
            new Class { Course = course, Semester = 1, Section = "B", AcademicYear = "2026" });
        await db.SaveChangesAsync();
        var controller = CreateController(db);

        var result = await controller.RegisterUser(new RegisterRequestDto
        {
            Name = "New Student", Email = "new@test.local", Roll = "Student", CourseId = course.Id
        }, CancellationToken.None);

        var conflict = Assert.IsType<ConflictObjectResult>(result);
        Assert.Contains("class_selection_required", JsonSerializer.Serialize(conflict.Value));
        Assert.Empty(db.Users);
    }

    [Fact]
    public async Task Single_class_registration_verifies_and_enrolls_once_without_accepting_marks()
    {
        await using var db = CreateDb(nameof(Single_class_registration_verifies_and_enrolls_once_without_accepting_marks));
        var course = new Course { Code = "IT", Name = "Information Technology", DurationYears = 4 };
        var cls = new Class { Course = course, Semester = 1, Section = "A", AcademicYear = "2026" };
        db.Courses.Add(course);
        db.Classes.Add(cls);
        await db.SaveChangesAsync();
        var otp = new FakeOtpService { IsValid = true };
        var controller = CreateController(db, otp);

        await controller.RegisterUser(new RegisterRequestDto
        {
            Name = "New Student", Email = "student@test.local", Roll = "Student", CourseId = course.Id
        }, CancellationToken.None);
        var verify = await controller.VerifyOtp(new VerifyOtpDto { Email = "student@test.local", Otp = "123456" }, CancellationToken.None);
        var verifyAgain = await controller.VerifyOtp(new VerifyOtpDto { Email = "student@test.local", Otp = "123456" }, CancellationToken.None);

        Assert.IsType<OkObjectResult>(verify);
        Assert.IsType<OkObjectResult>(verifyAgain);
        Assert.Equal(1, await db.StudentEnrollments.CountAsync());
        Assert.Equal(0, await db.Students.Select(s => s.Marks).SingleAsync());
    }

    [Fact]
    public async Task Teacher_department_is_server_validated_and_account_starts_unapproved()
    {
        await using var db = CreateDb(nameof(Teacher_department_is_server_validated_and_account_starts_unapproved));
        var controller = CreateController(db);
        var invalid = await controller.RegisterUser(new RegisterRequestDto
        {
            Name = "Teacher", Email = "teacher@test.local", Roll = "Teacher", Department = "Not A Department"
        }, CancellationToken.None);
        Assert.IsType<BadRequestObjectResult>(invalid);

        var valid = await controller.RegisterUser(new RegisterRequestDto
        {
            Name = "Teacher", Email = "teacher@test.local", Roll = "Teacher", Department = "Physics"
        }, CancellationToken.None);
        Assert.IsType<OkObjectResult>(valid);
        var user = await db.Users.SingleAsync();
        Assert.False(user.IsApproved);
        Assert.Equal("Physics", await db.Teachers.Select(t => t.Department).SingleAsync());
    }

    private static AppDbContext CreateDb(string name)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(options);
    }

    private static AuthController CreateController(AppDbContext db, FakeOtpService? otp = null) =>
        new(db, new FakeEmailService(), otp ?? new FakeOtpService(), new FakeJwtService(),
            new RegistrationCatalogService(db, Options.Create(new RegistrationOptions { Departments = ["Physics"] })));

    private sealed class FakeEmailService : IEmailService
    {
        public Task SendEmailAsync(string toEmail, string subject, string body) => Task.CompletedTask;
    }

    private sealed class FakeOtpService : IOtpService
    {
        public bool IsValid { get; set; }
        public Task<string> GenerateOtpAsync(string email) => Task.FromResult("123456");
        public Task<bool> VerifyOtpAsync(string email, string otp) => Task.FromResult(IsValid && otp == "123456");
        public Task InvalidateActiveOtpsAsync(string email) => Task.CompletedTask;
    }

    private sealed class FakeJwtService : IJwtService
    {
        public string GenerateToken(User user) => "test-token";
    }
}
