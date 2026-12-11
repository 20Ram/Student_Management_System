using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

using CrudOperation.Api.Controllers.Academics;
using CrudOperation.Api.Controllers.Admin;
using CrudOperation.Api.Controllers.Auth;
using CrudOperation.Api.Controllers.Enrollments;
using CrudOperation.Api.Controllers.Students;
using CrudOperation.Application.DTOs.Auth;
using CrudOperation.Application.DTOs.Common;
using CrudOperation.Application.DTOs.Documents;
using CrudOperation.Application.DTOs.Enrollments;
using CrudOperation.Application.DTOs.Fees;
using CrudOperation.Application.DTOs.Students;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Academics;
using CrudOperation.Application.Services.Assistant;
using CrudOperation.Application.Services.Auth;
using CrudOperation.Application.Services.Documents;
using CrudOperation.Application.Services.Fees;
using CrudOperation.Application.Services.Students;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Tests;

public sealed class BugFixVerificationTests
{
    private static AppDbContext CreateDb(string name)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(options);
    }

    private static ClaimsPrincipal MakeUser(int userId, string role, string email) =>
        new(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
            new Claim(ClaimTypes.Role, role),
            new Claim(ClaimTypes.Email, email)
        ], "TestAuth"));

    private static void AttachUser(ControllerBase controller, int userId, string role, string email)
    {
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = MakeUser(userId, role, email) }
        };
    }

    [Fact]
    public async Task BUG01_Unenroll_clears_CurrentEnrollmentKey_and_allows_reenrollment_preserving_history()
    {
        await using var db = CreateDb(nameof(BUG01_Unenroll_clears_CurrentEnrollmentKey_and_allows_reenrollment_preserving_history));
        var course = new Course { Id = 1, Code = "CS", Name = "Computer Science", DurationYears = 4, IsActive = true };
        var classA = new Class { Id = 10, CourseId = 1, Course = course, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var classB = new Class { Id = 11, CourseId = 1, Course = course, Semester = 1, Section = "B", AcademicYear = "2026-2027", IsActive = true };
        var user = new User { Id = 100, Name = "Alice", Email = "alice@test.local", Roll = "Student", IsEmailVerified = true };
        var student = new Student { Id = 200, UserId = 100, User = user, Name = "Alice", Email = "alice@test.local", IsActive = true };
        db.AddRange(course, classA, classB, user, student);
        await db.SaveChangesAsync();

        var controller = new EnrollmentsController(db);
        AttachUser(controller, 1, "Admin", "admin@test.local");

        var enrollA = await controller.Enroll(new EnrollStudentDto { StudentId = student.Id, ClassId = classA.Id }, CancellationToken.None);
        Assert.IsType<OkObjectResult>(enrollA);

        var firstEnrollment = await db.StudentEnrollments.SingleAsync(e => e.ClassId == classA.Id);
        Assert.True(firstEnrollment.IsCurrent);
        Assert.Equal(student.Id.ToString(), firstEnrollment.CurrentEnrollmentKey);

        var unenrollResult = await controller.Unenroll(firstEnrollment.Id, CancellationToken.None);
        Assert.IsType<OkObjectResult>(unenrollResult);
        Assert.False(firstEnrollment.IsCurrent);
        Assert.Null(firstEnrollment.CurrentEnrollmentKey);

        var enrollB = await controller.Enroll(new EnrollStudentDto { StudentId = student.Id, ClassId = classB.Id }, CancellationToken.None);
        Assert.IsType<OkObjectResult>(enrollB);

        var allEnrollments = await db.StudentEnrollments.OrderBy(e => e.ClassId).ToListAsync();
        Assert.Equal(2, allEnrollments.Count);
        Assert.False(allEnrollments[0].IsCurrent);
        Assert.Null(allEnrollments[0].CurrentEnrollmentKey);
        Assert.True(allEnrollments[1].IsCurrent);
        Assert.Equal(student.Id.ToString(), allEnrollments[1].CurrentEnrollmentKey);
    }

    [Fact]
    public async Task BUG02_OtpService_enforces_five_attempts_and_prevents_resend_bypass()
    {
        await using var db = CreateDb(nameof(BUG02_OtpService_enforces_five_attempts_and_prevents_resend_bypass));
        var otpService = new OtpService(db);
        const string email = "student@test.local";

        await otpService.GenerateOtpAsync(email);
        for (int i = 0; i < 4; i++)
        {
            Assert.False(await otpService.VerifyOtpAsync(email, "000000"));
        }

        // Resend must carry forward the 4 failed attempts instead of resetting to 0
        var newOtp = await otpService.GenerateOtpAsync(email);
        Assert.False(await otpService.VerifyOtpAsync(email, "000000")); // 5th attempt hits MaxAttempts

        // Even the real code must now fail because attempts == 5
        Assert.False(await otpService.VerifyOtpAsync(email, newOtp));

        // Generating another OTP while actively locked out must be rejected
        await Assert.ThrowsAsync<InvalidOperationException>(() => otpService.GenerateOtpAsync(email));
    }

    [Fact]
    public void BUG02_AuthController_actions_have_rate_limiting_attributes()
    {
        var type = typeof(AuthController);
        foreach (var method in new[] { "RegisterUser", "ResendRegistrationOtp", "LoginUser" })
        {
            var attr = type.GetMethod(method)?.GetCustomAttribute<EnableRateLimitingAttribute>();
            Assert.NotNull(attr);
            Assert.Equal("auth-otp", attr!.PolicyName);
        }
        foreach (var method in new[] { "VerifyOtp", "VerifyLogin" })
        {
            var attr = type.GetMethod(method)?.GetCustomAttribute<EnableRateLimitingAttribute>();
            Assert.NotNull(attr);
            Assert.Equal("auth-verify", attr!.PolicyName);
        }
    }

    [Fact]
    public async Task Teacher_can_view_and_update_assigned_student_marks_with_ownership_audit_and_boundaries()
    {
        await using var db = CreateDb(nameof(Teacher_can_view_and_update_assigned_student_marks_with_ownership_audit_and_boundaries));
        var adminUser = new User { Id = 1, Name = "Admin", Email = "admin@test.local", Roll = "Admin", IsEmailVerified = true, IsActive = true };
        var teacherUser = new User { Id = 10, Name = "Prof", Email = "prof@test.local", Roll = "Teacher", IsEmailVerified = true, IsApproved = true };
        var teacher = new Teacher { Id = 20, UserId = 10, User = teacherUser, Name = "Prof", Email = "prof@test.local", Department = "CS", IsActive = true };
        var course = new Course { Id = 30, Code = "CS", Name = "Computer Science", DurationYears = 4, IsActive = true };
        var cls = new Class { Id = 40, CourseId = 30, Course = course, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var otherCls = new Class { Id = 41, CourseId = 30, Course = course, Semester = 1, Section = "B", AcademicYear = "2026-2027", IsActive = true };
        var subj = new Subject { Id = 50, ClassId = 40, Class = cls, Code = "CS101", Name = "Intro", Credits = 3, IsActive = true };
        var studentUser = new User { Id = 60, Name = "Stu", Email = "stu@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true };
        var student = new Student { Id = 70, UserId = 60, User = studentUser, Name = "Stu", Email = "stu@test.local", Age = 20, Course = "Computer Science", Marks = 88.5, IsActive = true };
        var outsideUser = new User { Id = 61, Name = "Out", Email = "out@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true };
        var outsideStudent = new Student { Id = 71, UserId = 61, User = outsideUser, Name = "Out", Email = "out@test.local", Age = 19, Course = "Computer Science", Marks = 20.0, IsActive = true };
        db.AddRange(
            adminUser, teacherUser, teacher, course, cls, otherCls, subj, studentUser, student, outsideUser, outsideStudent,
            new StudentEnrollment { StudentId = 70, ClassId = 40, IsCurrent = true, CurrentEnrollmentKey = "70" },
            new StudentEnrollment { StudentId = 71, ClassId = 41, IsCurrent = true, CurrentEnrollmentKey = "71" },
            new TeacherAssignment { TeacherId = 20, SubjectId = 50 });
        await db.SaveChangesAsync();

        var access = new AcademicAccessService(db);
        var tc = new TeacherController(db, new StubEmailService(), access);
        AttachUser(tc, 10, "Teacher", "prof@test.local");

        // Dashboard computes average_Marks strictly from assigned students (88.5, excluding outsideStudent 20.0)
        var dash = Assert.IsType<OkObjectResult>(await tc.Dashboard());
        var dashJson = JsonSerializer.Serialize(dash.Value);
        Assert.Contains("88.5", dashJson);
        Assert.DoesNotContain("54.25", dashJson);

        // GetStudent returns Marks for assigned student while still omitting Course
        var getStu = Assert.IsType<OkObjectResult>(await tc.GetStudent("stu@test.local"));
        var stuJson = JsonSerializer.Serialize(getStu.Value);
        Assert.Contains("88.5", stuJson);
        Assert.DoesNotContain("Computer Science", stuJson);

        // Unassigned Teacher GET & PUT -> 403 Forbidden
        Assert.Equal(403, Assert.IsType<ObjectResult>(await tc.GetStudent("out@test.local")).StatusCode);
        Assert.Equal(403, Assert.IsType<ObjectResult>(await tc.UpdateStudent("out@test.local", new UpdateStudentDto { Marks = 75 })).StatusCode);

        // Paginated student list for Teacher includes Marks and excludes Course & unassigned student
        var paged = await new StudentService(db).GetStudentsAsync(new PaginationQueryDto(), teacherUser.Id);
        Assert.Equal(1, paged.TotalRecord);
        var pagedJson = JsonSerializer.Serialize(paged.Data);
        Assert.Contains("88.5", pagedJson);
        Assert.DoesNotContain("Computer Science", pagedJson);

        // Invalid Marks (-5 and 150) -> 400 Bad Request
        Assert.IsType<BadRequestObjectResult>(await tc.UpdateStudent("stu@test.local", new UpdateStudentDto { Marks = -5 }));
        Assert.IsType<BadRequestObjectResult>(await tc.UpdateStudent("stu@test.local", new UpdateStudentDto { Marks = 150 }));
        Assert.Equal(88.5, (await db.Students.FindAsync(70))!.Marks);

        // Attempt to change Email -> 403
        var emailChange = await tc.UpdateStudent("stu@test.local", new UpdateStudentDto { Email = "hacked@test.local" });
        Assert.Equal(403, Assert.IsType<ObjectResult>(emailChange).StatusCode);
        Assert.Equal("stu@test.local", (await db.Users.FindAsync(60))!.Email);

        // Attempt to change Course -> 403
        var courseChange = await tc.UpdateStudent("stu@test.local", new UpdateStudentDto { Course = "Physics" });
        Assert.Equal(403, Assert.IsType<ObjectResult>(courseChange).StatusCode);

        // Assigned Teacher updates Marks -> 200 OK + AuditLog created
        var marksUpdate = Assert.IsType<OkObjectResult>(await tc.UpdateStudent("stu@test.local", new UpdateStudentDto { Marks = 94.5 }));
        Assert.Contains("94.5", JsonSerializer.Serialize(marksUpdate.Value));
        Assert.Equal(94.5, (await db.Students.FindAsync(70))!.Marks);
        var audit = await db.AuditLogs.SingleAsync(a => a.Action == "UPDATE_STUDENT_MARKS");
        Assert.Contains("ActorUserId=10", audit.Details);
        Assert.Contains("Role=Teacher", audit.Details);
        Assert.Contains("TargetStudentId=70", audit.Details);
        Assert.Contains("PreviousMarks=88.5", audit.Details);
        Assert.Contains("NewMarks=94.5", audit.Details);

        // Valid Name + Age update succeeds
        var validUpdate = Assert.IsType<OkObjectResult>(await tc.UpdateStudent("stu@test.local", new UpdateStudentDto { Name = "Stu Updated", Age = 21 }));
        Assert.Equal("Stu Updated", (await db.Students.FindAsync(70))!.Name);
        Assert.Equal(21, (await db.Students.FindAsync(70))!.Age);

        // Admin can update any student's marks (including outsideStudent) -> 200 OK + AuditLog
        var adminTc = new TeacherController(db, new StubEmailService(), access);
        AttachUser(adminTc, 1, "Admin", "admin@test.local");
        Assert.IsType<OkObjectResult>(await adminTc.UpdateStudent("out@test.local", new UpdateStudentDto { Marks = 77.5 }));
        Assert.Equal(77.5, (await db.Students.FindAsync(71))!.Marks);

        // Student cannot update own marks -> 403 Forbidden; can read own academics including marks
        var stuCtrl = new StudentsController(new StudentService(db));
        AttachUser(stuCtrl, 60, "Student", "stu@test.local");
        var stuEdit = await stuCtrl.UpdateStudent(new UpdateStudentDto { Marks = 100 });
        Assert.Equal(403, Assert.IsType<ObjectResult>(stuEdit).StatusCode);

        var myCtrl = new MyAcademicsController(db);
        AttachUser(myCtrl, 60, "Student", "stu@test.local");
        var myAcad = Assert.IsType<OkObjectResult>(await myCtrl.MyAcademics(CancellationToken.None));
        var myAcadJson = JsonSerializer.Serialize(myAcad.Value);
        Assert.Contains("94.5", myAcadJson);
        Assert.DoesNotContain("Department", myAcadJson, StringComparison.OrdinalIgnoreCase);

        // UpdateTeacher returns "teacher" property and blocks duplicate email
        var otherUser = new User { Id = 99, Name = "Other", Email = "other@test.local", Roll = "Student" };
        db.Users.Add(otherUser);
        await db.SaveChangesAsync();

        var dupTeacher = await tc.UpdateTeacher(new UpdateTeacherDto { Email = "other@test.local" });
        Assert.IsType<ConflictObjectResult>(dupTeacher);

        var okTeacher = Assert.IsType<OkObjectResult>(await tc.UpdateTeacher(new UpdateTeacherDto { Name = "Prof Updated" }));
        Assert.Contains("\"teacher\"", JsonSerializer.Serialize(okTeacher.Value));
    }

    [Fact]
    public async Task BUG06_Teacher_cannot_access_unassigned_class_or_subject_but_can_access_assigned()
    {
        await using var db = CreateDb(nameof(BUG06_Teacher_cannot_access_unassigned_class_or_subject_but_can_access_assigned));
        var teacherUser = new User { Id = 10, Name = "Prof", Email = "prof@test.local", Roll = "Teacher", IsEmailVerified = true, IsApproved = true };
        var teacher = new Teacher { Id = 20, UserId = 10, User = teacherUser, Name = "Prof", Email = "prof@test.local", IsActive = true };
        var course = new Course { Id = 30, Code = "CS", Name = "CS", DurationYears = 4, IsActive = true };
        var assignedClass = new Class { Id = 40, CourseId = 30, Course = course, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var unassignedClass = new Class { Id = 41, CourseId = 30, Course = course, Semester = 1, Section = "B", AcademicYear = "2026-2027", IsActive = true };
        var assignedSubject = new Subject { Id = 50, ClassId = 40, Class = assignedClass, Code = "CS101", Name = "One", IsActive = true };
        var unassignedSubject = new Subject { Id = 51, ClassId = 41, Class = unassignedClass, Code = "CS102", Name = "Two", IsActive = true };
        db.AddRange(teacherUser, teacher, course, assignedClass, unassignedClass, assignedSubject, unassignedSubject,
            new TeacherAssignment { TeacherId = 20, SubjectId = 50 });
        await db.SaveChangesAsync();

        var access = new AcademicAccessService(db);
        var classesCtrl = new ClassesController(new ClassService(db), access);
        var subjectsCtrl = new SubjectsController(new SubjectService(db), access);
        AttachUser(classesCtrl, 10, "Teacher", "prof@test.local");
        AttachUser(subjectsCtrl, 10, "Teacher", "prof@test.local");

        var assignedClassRes = Assert.IsType<OkObjectResult>(await classesCtrl.GetById(40));
        var assignedClassJson = JsonSerializer.Serialize(assignedClassRes.Value);
        Assert.DoesNotContain("CourseName", assignedClassJson);
        Assert.DoesNotContain("CourseCode", assignedClassJson);
        Assert.DoesNotContain("CourseId", assignedClassJson);
        Assert.Equal(403, Assert.IsType<ObjectResult>(await classesCtrl.GetById(41)).StatusCode);

        Assert.IsType<OkObjectResult>(await subjectsCtrl.GetById(50));
        Assert.Equal(403, Assert.IsType<ObjectResult>(await subjectsCtrl.GetById(51)).StatusCode);

        // Verify [Authorize] attributes do not stack Roles="Admin" at class level over GetById(Roles="Admin,Teacher")
        var classAttr = typeof(ClassesController).GetCustomAttribute<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>();
        Assert.NotNull(classAttr);
        Assert.Null(classAttr!.Roles);
        var subjectAttr = typeof(SubjectsController).GetCustomAttribute<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>();
        Assert.NotNull(subjectAttr);
        Assert.Null(subjectAttr!.Roles);

        // Verify Teacher can load assigned ClassRosterController students (with Marks, without Course) & 403 on unassigned class
        var stuUser = new User { Id = 60, Name = "Alice", Email = "alice@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true };
        var stu = new Student { Id = 70, UserId = 60, User = stuUser, Name = "Alice", Email = "alice@test.local", Age = 20, Marks = 91.5, Course = "CS", IsActive = true };
        db.AddRange(stuUser, stu, new StudentEnrollment { StudentId = 70, ClassId = 40, IsCurrent = true, CurrentEnrollmentKey = "70" });
        await db.SaveChangesAsync();

        var rosterCtrl = new ClassRosterController(db, access);
        AttachUser(rosterCtrl, 10, "Teacher", "prof@test.local");
        var rosterStudents = Assert.IsType<OkObjectResult>(await rosterCtrl.Students(40, CancellationToken.None));
        var rosterStudentsJson = JsonSerializer.Serialize(rosterStudents.Value);
        Assert.Contains("Alice", rosterStudentsJson);
        Assert.Contains("91.5", rosterStudentsJson);
        Assert.DoesNotContain("Course", rosterStudentsJson);
        Assert.Equal(403, Assert.IsType<ObjectResult>(await rosterCtrl.Students(41, CancellationToken.None)).StatusCode);
        var rosterSubjects = Assert.IsType<OkObjectResult>(await rosterCtrl.Subjects(40, CancellationToken.None));
        Assert.Contains("CS101", JsonSerializer.Serialize(rosterSubjects.Value));
    }

    [Fact]
    public async Task BUG08_BUG11_Login_handles_smtp_failure_and_avoids_account_enumeration()
    {
        await using var db = CreateDb(nameof(BUG08_BUG11_Login_handles_smtp_failure_and_avoids_account_enumeration));
        db.Users.AddRange(
            new User { Id = 1, Name = "Verified", Email = "verified@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true },
            new User { Id = 2, Name = "Unverified", Email = "unverified@test.local", Roll = "Student", IsEmailVerified = false, IsActive = true },
            new User { Id = 3, Name = "Inactive", Email = "inactive@test.local", Roll = "Student", IsEmailVerified = true, IsActive = false },
            new User { Id = 4, Name = "PendingTeacher", Email = "teacher@test.local", Roll = "Teacher", IsEmailVerified = true, IsActive = true, IsApproved = false }
        );
        await db.SaveChangesAsync();

        var otpService = new OtpService(db);
        var catalog = new RegistrationCatalogService(db, Options.Create(new RegistrationOptions { Departments = ["CS"] }));

        // Test generic response for unknown, unverified, inactive, unapproved
        var okEmailCtrl = new AuthController(db, new StubEmailService(), otpService, new StubJwtService(), catalog);
        foreach (var email in new[] { "unknown@test.local", "unverified@test.local", "inactive@test.local", "teacher@test.local", "verified@test.local" })
        {
            var res = Assert.IsType<OkObjectResult>(await okEmailCtrl.LoginUser(new LoginRequestDto { Email = email }));
            Assert.Contains("If an eligible account exists", JsonSerializer.Serialize(res.Value));
        }

        // Only 1 OTP should have been created (for verified@test.local)
        Assert.Equal(1, await db.OtpVerifications.CountAsync());

        // Test SMTP failure returns 503 and invalidates newly created OTP
        var failingCtrl = new AuthController(db, new FailingEmailService(), otpService, new StubJwtService(), catalog);
        var smtpFailRes = Assert.IsType<ObjectResult>(await failingCtrl.LoginUser(new LoginRequestDto { Email = "verified@test.local" }));
        Assert.Equal(503, smtpFailRes.StatusCode);
        Assert.All(await db.OtpVerifications.ToListAsync(), o => Assert.True(o.IsUsed));
    }

    [Fact]
    public async Task BUG09_SoftDelete_cascades_and_excludes_inactive_students_and_inactive_course_classes()
    {
        await using var db = CreateDb(nameof(BUG09_SoftDelete_cascades_and_excludes_inactive_students_and_inactive_course_classes));
        var admin = new User { Id = 1, Name = "Admin", Email = "admin@test.local", Roll = "Admin", IsEmailVerified = true, IsActive = true };
        var stuUser = new User { Id = 2, Name = "Bob", Email = "bob@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true };
        var stu = new Student { Id = 10, UserId = 2, User = stuUser, Name = "Bob", Email = "bob@test.local", IsActive = true };
        var activeCourse = new Course { Id = 20, Code = "ACT", Name = "Active", DurationYears = 3, IsActive = true };
        var inactiveCourse = new Course { Id = 21, Code = "OLD", Name = "Inactive", DurationYears = 3, IsActive = false };
        var c1 = new Class { Id = 30, CourseId = 20, Course = activeCourse, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var c2 = new Class { Id = 31, CourseId = 21, Course = inactiveCourse, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var enrollment = new StudentEnrollment { Id = 40, StudentId = 10, ClassId = 30, IsCurrent = true, CurrentEnrollmentKey = "10" };
        db.AddRange(admin, stuUser, stu, activeCourse, inactiveCourse, c1, c2, enrollment);
        await db.SaveChangesAsync();

        var adminCtrl = new AdminController(db, new StubEmailService(), new OtpService(db), NullLogger<AdminController>.Instance);
        AttachUser(adminCtrl, 1, "Admin", "admin@test.local");

        // Admin cannot delete self
        Assert.IsType<BadRequestObjectResult>(await adminCtrl.DeleteUser(1));

        // Delete student user -> cascades IsActive=false and clears current enrollment
        Assert.IsType<OkObjectResult>(await adminCtrl.DeleteUser(2));
        Assert.False((await db.Students.FindAsync(10))!.IsActive);
        Assert.False((await db.StudentEnrollments.FindAsync(40))!.IsCurrent);
        Assert.Null((await db.StudentEnrollments.FindAsync(40))!.CurrentEnrollmentKey);

        // GetStudentsAsync excludes deactivated student
        var paged = await new StudentService(db).GetStudentsAsync(new PaginationQueryDto(), null);
        Assert.Equal(0, paged.TotalRecord);

        // ClassService excludes classes of inactive courses
        var activeClasses = await new ClassService(db).GetAllAsync(includeInactive: false);
        Assert.Single(activeClasses);
        Assert.Equal(30, activeClasses[0].Id);
    }

    [Fact]
    public async Task BUG10_ChatDataService_scopes_teacher_stats_courses_and_documents()
    {
        await using var db = CreateDb(nameof(BUG10_ChatDataService_scopes_teacher_stats_courses_and_documents));
        var teacherUser = new User { Id = 10, Name = "Prof", Email = "prof@test.local", Roll = "Teacher", IsEmailVerified = true, IsApproved = true };
        var teacher = new Teacher { Id = 20, UserId = 10, User = teacherUser, Name = "Prof", Email = "prof@test.local", Department = "CS", IsActive = true };
        var course = new Course { Id = 30, Code = "CS", Name = "CS", DurationYears = 4, IsActive = true };
        var clsA = new Class { Id = 40, CourseId = 30, Course = course, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var clsB = new Class { Id = 41, CourseId = 30, Course = course, Semester = 1, Section = "B", AcademicYear = "2026-2027", IsActive = true };
        var subj = new Subject { Id = 50, ClassId = 40, Class = clsA, Code = "CS101", Name = "Algo", IsActive = true };
        var s1 = new Student { Id = 60, UserId = 61, Name = "InClass", Email = "in@test.local", Marks = 95, IsActive = true };
        var s2 = new Student { Id = 70, UserId = 71, Name = "OutClass", Email = "out@test.local", Marks = 40, IsActive = true };
        db.AddRange(
            teacherUser, teacher, course, clsA, clsB, subj, s1, s2,
            new User { Id = 61, Name = "InClass", Email = "in@test.local", Roll = "Student" },
            new User { Id = 71, Name = "OutClass", Email = "out@test.local", Roll = "Student" },
            new StudentEnrollment { StudentId = 60, ClassId = 40, IsCurrent = true, CurrentEnrollmentKey = "60" },
            new StudentEnrollment { StudentId = 70, ClassId = 41, IsCurrent = true, CurrentEnrollmentKey = "70" },
            new TeacherAssignment { TeacherId = 20, SubjectId = 50 },
            new Document { Id = 80, StudentId = 60, UserId = 61, FileName = "assigned.pdf", StoredFileName = "a.pdf", ContentType = "application/pdf", FileSize = 10, UploadedAt = DateTime.UtcNow },
            new Document { Id = 81, StudentId = 70, UserId = 71, FileName = "secret.pdf", StoredFileName = "b.pdf", ContentType = "application/pdf", FileSize = 10, UploadedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();

        var chatData = new ChatDataService(db);

        var teacherStats = await chatData.GetStudentStatisticsAsync("10", "Teacher");
        Assert.Contains("Assigned students: 1", teacherStats);
        Assert.DoesNotContain("Average marks", teacherStats);

        var teacherCourse = await chatData.GetCourseContextAsync("10", "Teacher");
        Assert.Contains("CS101 Algo", teacherCourse);

        var teacherDocs = await chatData.GetDocumentContextAsync("10", "Teacher");
        Assert.Contains("assigned.pdf", teacherDocs);
        Assert.DoesNotContain("secret.pdf", teacherDocs);
    }

    [Fact]
    public async Task BUG13_FeeService_uses_InstitutionClock_for_overdue_boundary()
    {
        await using var db = CreateDb(nameof(BUG13_FeeService_uses_InstitutionClock_for_overdue_boundary));
        var stuUser = new User { Id = 1, Name = "Stu", Email = "stu@test.local", Roll = "Student" };
        var stu = new Student { Id = 10, UserId = 1, User = stuUser, Name = "Stu", Email = "stu@test.local", IsActive = true };
        db.AddRange(stuUser, stu);
        await db.SaveChangesAsync();

        // Suppose institution Today is 2026-12-12, while UTC might still be 2026-12-11
        var clock = new FixedClock(new DateOnly(2026, 12, 12));
        var service = new FeeService(db, clock);

        await service.CreateAsync(new CreateFeeDto
        {
            StudentId = 10,
            Title = "Tuition",
            TotalAmount = 1000,
            DueDate = new DateTime(2026, 12, 11)
        }, "admin@test.local");

        var list = await service.GetAllAsync(null, "overdue", 1, 10);
        Assert.Single(list);
        Assert.Equal("Overdue", list[0].Status);
    }

    [Fact]
    public async Task DocumentService_rejects_spoofed_file_signature()
    {
        await using var db = CreateDb(nameof(DocumentService_rejects_spoofed_file_signature));
        var stuUser = new User { Id = 1, Name = "Stu", Email = "stu@test.local", Roll = "Student" };
        var stu = new Student { Id = 10, UserId = 1, User = stuUser, Name = "Stu", Email = "stu@test.local", IsActive = true };
        db.AddRange(stuUser, stu);
        await db.SaveChangesAsync();

        var service = new DocumentService(db, new StubWebHostEnv(), new AcademicAccessService(db));
        await using var fakePdf = new MemoryStream(Encoding.UTF8.GetBytes("MZ_NOT_A_PDF"));
        var formFile = new FormFile(fakePdf, 0, fakePdf.Length, "File", "malware.pdf")
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/pdf"
        };

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.UploadAsync(new DocumentUploadDto { StudentId = 10, File = formFile }, 1, "Student"));
    }

    [Fact]
    public void JwtService_generates_utc_one_hour_expiry()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["JwtSettings:SecretKey"] = "this-is-a-test-secret-key-with-at-least-32-bytes!",
                ["JwtSettings:Issuer"] = "TestIssuer",
                ["JwtSettings:Audience"] = "TestAudience"
            })
            .Build();

        var before = DateTime.UtcNow;
        var token = new JwtService(config).GenerateToken(new User { Id = 1, Name = "A", Email = "a@test.local", Roll = "Admin" });
        var handler = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
        var jwt = handler.ReadJwtToken(token);
        Assert.InRange(jwt.ValidTo, before.AddMinutes(59), before.AddMinutes(61));
    }

    private sealed class StubEmailService : IEmailService
    {
        public Task SendEmailAsync(string toEmail, string subject, string body) => Task.CompletedTask;
    }

    private sealed class FailingEmailService : IEmailService
    {
        public Task SendEmailAsync(string toEmail, string subject, string body) =>
            throw new SocketException((int)SocketError.ConnectionRefused);
    }

    private sealed class StubJwtService : IJwtService
    {
        public string GenerateToken(User user) => "test-jwt-token";
    }

    private sealed class FixedClock(DateOnly today) : IInstitutionClock
    {
        public string TimeZoneId => "Asia/Kolkata";
        public DateTimeOffset Now => new(today.ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(5.5));
        public DateOnly Today => today;
    }

    private sealed class StubWebHostEnv : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = Path.Combine(Path.GetTempPath(), "sms-test-wwwroot");
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ApplicationName { get; set; } = "CrudOperation.Tests";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public string EnvironmentName { get; set; } = "Testing";
    }
}
