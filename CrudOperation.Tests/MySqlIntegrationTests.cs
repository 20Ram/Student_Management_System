using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Xunit;

using CrudOperation.Api.Controllers.Academics;
using CrudOperation.Api.Controllers.Enrollments;
using CrudOperation.Application.DTOs.Common;
using CrudOperation.Application.DTOs.Enrollments;
using CrudOperation.Application.DTOs.Fees;
using CrudOperation.Application.Services.Academics;
using CrudOperation.Application.Services.Assistant;
using CrudOperation.Application.Services.Fees;
using CrudOperation.Application.Services.Students;
using CrudOperation.Domain.Entities;
using CrudOperation.Domain.Enums;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Tests;

public sealed class MySqlIntegrationTests
{
    private static AppDbContext? TryCreateMySqlDb()
    {
        var conn = Environment.GetEnvironmentVariable("SMS_MYSQL_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(conn)) return null;

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(conn, ServerVersion.Parse("8.0.36-mysql"))
            .Options;
        return new AppDbContext(options);
    }

    [Fact]
    public async Task MySql_Enroll_Unenroll_ReEnroll_and_QueryTranslations_succeed()
    {
        await using var db = TryCreateMySqlDb();
        if (db is null) return; // Skipped unless SMS_MYSQL_TEST_CONNECTION is set

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var course = new Course { Code = $"C{suffix}", Name = $"Course {suffix}", DurationYears = 4, IsActive = true };
        var inactiveCourse = new Course { Code = $"I{suffix}", Name = $"Inactive {suffix}", DurationYears = 4, IsActive = false };
        var classA = new Class { Course = course, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var classB = new Class { Course = course, Semester = 1, Section = "B", AcademicYear = "2026-2027", IsActive = true };
        var classInactiveCourse = new Class { Course = inactiveCourse, Semester = 1, Section = "A", AcademicYear = "2026-2027", IsActive = true };
        var user = new User { Name = "MySql Student", Email = $"ms-{suffix}@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true };
        var student = new Student { User = user, Name = "MySql Student", Email = $"ms-{suffix}@test.local", Course = course.Name, IsActive = true };

        db.AddRange(course, inactiveCourse, classA, classB, classInactiveCourse, user, student);
        await db.SaveChangesAsync();

        try
        {
            var ctrl = new EnrollmentsController(db)
            {
                ControllerContext = new ControllerContext
                {
                    HttpContext = new DefaultHttpContext
                    {
                        User = new ClaimsPrincipal(new ClaimsIdentity(
                            [new Claim(ClaimTypes.NameIdentifier, "1"), new Claim(ClaimTypes.Role, "Admin"), new Claim(ClaimTypes.Email, "admin@test.local")],
                            "Test"))
                    }
                }
            };

            Assert.IsType<OkObjectResult>(await ctrl.Enroll(new EnrollStudentDto { StudentId = student.Id, ClassId = classA.Id }, CancellationToken.None));
            var eA = await db.StudentEnrollments.SingleAsync(e => e.StudentId == student.Id && e.ClassId == classA.Id);
            Assert.Equal(student.Id.ToString(), eA.CurrentEnrollmentKey);

            Assert.IsType<OkObjectResult>(await ctrl.Unenroll(eA.Id, CancellationToken.None));
            Assert.Null((await db.StudentEnrollments.FindAsync(eA.Id))!.CurrentEnrollmentKey);

            // Real MySQL unique index IX_StudentEnrollments_CurrentEnrollmentKey must allow re-enrollment into Class B
            Assert.IsType<OkObjectResult>(await ctrl.Enroll(new EnrollStudentDto { StudentId = student.Id, ClassId = classB.Id }, CancellationToken.None));
            var eB = await db.StudentEnrollments.SingleAsync(e => e.StudentId == student.Id && e.ClassId == classB.Id);
            Assert.True(eB.IsCurrent);
            Assert.Equal(student.Id.ToString(), eB.CurrentEnrollmentKey);

            // Verify Pomelo MySQL LINQ translations for StudentService, ClassService, and ChatDataService
            var paged = await new StudentService(db).GetStudentsAsync(new PaginationQueryDto { Search = suffix });
            Assert.Equal(1, paged.TotalRecord);

            var activeClasses = await new ClassService(db).GetAllAsync(includeInactive: false);
            Assert.DoesNotContain(activeClasses, c => c.Id == classInactiveCourse.Id);

            var chatCourse = await new ChatDataService(db).GetCourseContextAsync(user.Id.ToString(), "Student");
            Assert.Contains(course.Name, chatCourse);

            // Verify Teacher ClassDetail + ClassRosterController MySQL queries include Marks without Course leak
            var teacherUser = new User { Name = "MySql Teacher", Email = $"mt-{suffix}@test.local", Roll = "Teacher", IsEmailVerified = true, IsActive = true, IsApproved = true };
            var teacher = new Teacher { User = teacherUser, Name = "MySql Teacher", Email = $"mt-{suffix}@test.local", Department = "CS", IsActive = true };
            var subject = new Subject { Class = classB, Code = $"S{suffix}", Name = $"Subj {suffix}", Credits = 3, IsActive = true };
            db.AddRange(teacherUser, teacher, subject);
            await db.SaveChangesAsync();
            var assignment = new TeacherAssignment { TeacherId = teacher.Id, SubjectId = subject.Id };
            db.TeacherAssignments.Add(assignment);
            await db.SaveChangesAsync();

            try
            {
                var access = new AcademicAccessService(db);
                var teacherPrincipal = new ClaimsPrincipal(new ClaimsIdentity(
                    [new Claim(ClaimTypes.NameIdentifier, teacherUser.Id.ToString()), new Claim(ClaimTypes.Role, "Teacher"), new Claim(ClaimTypes.Email, teacherUser.Email)],
                    "Test"));

                var classesCtrl = new ClassesController(new ClassService(db), access)
                {
                    ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = teacherPrincipal } }
                };
                var rosterCtrl = new ClassRosterController(db, access)
                {
                    ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = teacherPrincipal } }
                };

                var clsOk = Assert.IsType<OkObjectResult>(await classesCtrl.GetById(classB.Id));
                Assert.DoesNotContain("CourseName", JsonSerializer.Serialize(clsOk.Value));
                Assert.Equal(403, Assert.IsType<ObjectResult>(await classesCtrl.GetById(classA.Id)).StatusCode);

                var rosterStu = Assert.IsType<OkObjectResult>(await rosterCtrl.Students(classB.Id, CancellationToken.None));
                Assert.Contains("Marks", JsonSerializer.Serialize(rosterStu.Value));
                Assert.Equal(403, Assert.IsType<ObjectResult>(await rosterCtrl.Students(classA.Id, CancellationToken.None)).StatusCode);
                var rosterSub = Assert.IsType<OkObjectResult>(await rosterCtrl.Subjects(classB.Id, CancellationToken.None));
                Assert.Contains(subject.Code, JsonSerializer.Serialize(rosterSub.Value));
            }
            finally
            {
                db.ChangeTracker.Clear();
                var a = await db.TeacherAssignments.FindAsync(assignment.Id);
                if (a != null) db.TeacherAssignments.Remove(a);
                var sb = await db.Subjects.FindAsync(subject.Id);
                if (sb != null) db.Subjects.Remove(sb);
                var t = await db.Teachers.FindAsync(teacher.Id);
                if (t != null) db.Teachers.Remove(t);
                var tu = await db.Users.FindAsync(teacherUser.Id);
                if (tu != null) db.Users.Remove(tu);
                await db.SaveChangesAsync();
            }
        }
        finally
        {
            // Clean up isolated test rows
            db.ChangeTracker.Clear();
            var enrollments = await db.StudentEnrollments.Where(e => e.StudentId == student.Id).ToListAsync();
            db.StudentEnrollments.RemoveRange(enrollments);
            var s = await db.Students.FindAsync(student.Id);
            if (s != null) db.Students.Remove(s);
            var u = await db.Users.FindAsync(user.Id);
            if (u != null) db.Users.Remove(u);
            var clss = await db.Classes.Where(c => c.CourseId == course.Id || c.CourseId == inactiveCourse.Id).ToListAsync();
            db.Classes.RemoveRange(clss);
            var crss = await db.Courses.Where(c => c.Id == course.Id || c.Id == inactiveCourse.Id).ToListAsync();
            db.Courses.RemoveRange(crss);
            var logs = await db.AuditLogs.Where(l => l.Details.Contains(student.Email)).ToListAsync();
            db.AuditLogs.RemoveRange(logs);
            await db.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task MySql_Razorpay_FinalizePayment_and_Duplicate_Payment_Logging()
    {
        await using var db = TryCreateMySqlDb();
        if (db is null) return; // Skipped unless SMS_MYSQL_TEST_CONNECTION is set

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var user = new User { Name = "Pay Student", Email = $"pay-{suffix}@test.local", Roll = "Student", IsEmailVerified = true, IsActive = true };
        var student = new Student { User = user, Name = "Pay Student", Email = $"pay-{suffix}@test.local", IsActive = true };
        db.AddRange(user, student);
        await db.SaveChangesAsync();

        var fee = new StudentFee { StudentId = student.Id, Title = $"Tuition {suffix}", TotalAmount = 500.00m, PaidAmount = 0m, DueDate = DateTime.UtcNow.AddDays(5) };
        db.StudentFees.Add(fee);
        await db.SaveChangesAsync();

        var orderId = $"order_{suffix}";
        var payId1 = $"pay_1_{suffix}";
        var payId2 = $"pay_2_{suffix}";
        var tx = new PaymentTransaction
        {
            UserId = user.Id.ToString(),
            FeeItemId = fee.Id,
            Amount = 500.00m,
            Currency = "INR",
            RazorpayOrderId = orderId,
            Status = PaymentStatus.Pending
        };
        db.PaymentTransactions.Add(tx);
        await db.SaveChangesAsync();

        try
        {
            const string secret = "test_razorpay_secret";
            const string webhookSecret = "test_webhook_secret";
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["RAZORPAY_KEY_ID"] = "rzp_test_id",
                    ["RAZORPAY_KEY_SECRET"] = secret,
                    ["RAZORPAY_WEBHOOK_SECRET"] = webhookSecret
                })
                .Build();

            var capturedJson = JsonSerializer.Serialize(new
            {
                id = payId1,
                order_id = orderId,
                status = "captured",
                captured = true,
                currency = "INR",
                amount = 50000L
            });
            var httpClient = new HttpClient(new FakeHttpHandler(capturedJson));
            var logger = new CapturingLogger<RazorpayPaymentService>();
            var svc = new RazorpayPaymentService(httpClient, db, config, new FeePaymentAmountProvider(db), logger);

            var sig1 = ComputeHmacHex(secret, $"{orderId}|{payId1}");
            var verify1 = await svc.VerifyPaymentAsync(new VerifyPaymentDto
            {
                PaymentTransactionId = tx.Id,
                RazorpayOrderId = orderId,
                RazorpayPaymentId = payId1,
                RazorpaySignature = sig1
            }, user.Id.ToString(), isAdmin: false);

            Assert.True(verify1.Success);
            db.ChangeTracker.Clear();
            Assert.Equal(500.00m, (await db.StudentFees.FindAsync(fee.Id))!.PaidAmount);

            // Simulate duplicate webhook with a DIFFERENT payment id for the already-paid transaction
            var webhookBody = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new
            {
                @event = "payment.captured",
                payload = new
                {
                    payment = new
                    {
                        entity = new
                        {
                            id = payId2,
                            order_id = orderId,
                            status = "captured",
                            captured = true,
                            currency = "INR",
                            amount = 50000L
                        }
                    }
                }
            }));
            var webhookSig = ComputeHmacHex(webhookSecret, webhookBody);
            var webhookOk = await svc.HandleWebhookAsync(webhookBody, webhookSig);

            Assert.True(webhookOk);
            Assert.Contains(logger.Messages, m => m.Level == LogLevel.Critical && m.Text.Contains("Possible duplicate successful payment"));
            db.ChangeTracker.Clear();
            Assert.Equal(500.00m, (await db.StudentFees.FindAsync(fee.Id))!.PaidAmount);
        }
        finally
        {
            db.ChangeTracker.Clear();
            var t = await db.PaymentTransactions.FindAsync(tx.Id);
            if (t != null) db.PaymentTransactions.Remove(t);
            var f = await db.StudentFees.FindAsync(fee.Id);
            if (f != null) db.StudentFees.Remove(f);
            var s = await db.Students.FindAsync(student.Id);
            if (s != null) db.Students.Remove(s);
            var u = await db.Users.FindAsync(user.Id);
            if (u != null) db.Users.Remove(u);
            await db.SaveChangesAsync();
        }
    }

    private static string ComputeHmacHex(string secret, string payload) =>
        ComputeHmacHex(secret, Encoding.UTF8.GetBytes(payload));

    private static string ComputeHmacHex(string secret, byte[] data) =>
        Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), data)).ToLowerInvariant();

    private sealed class FakeHttpHandler(string jsonResponse) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(jsonResponse, Encoding.UTF8, "application/json")
            });
    }

    private sealed class CapturingLogger<T> : ILogger<T>
    {
        public List<(LogLevel Level, string Text)> Messages { get; } = [];
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Messages.Add((logLevel, formatter(state, exception)));
    }
}
