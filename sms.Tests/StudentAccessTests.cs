using System;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Xunit;

using CrudOperation.Application.DTOs.Common;
using CrudOperation.Application.Services.Students;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Tests;

public class StudentAccessTests
{
    [Fact]
    public async Task Teacher_pagination_is_filtered_before_count_and_page()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new AppDbContext(options);

        var teacherUser = new User { Id = 10, Name = "Teacher", Email = "teacher@example.test", Roll = "Teacher", IsEmailVerified = true };
        var teacher = new Teacher { Id = 20, UserId = 10, User = teacherUser, Name = teacherUser.Name, Email = teacherUser.Email };
        var course = new Course { Id = 30, Code = "CS", Name = "Computer Science", DurationYears = 4 };
        var allowedClass = new Class { Id = 40, CourseId = course.Id, Course = course, AcademicYear = "2026" };
        var otherClass = new Class { Id = 41, CourseId = course.Id, Course = course, AcademicYear = "2026", Section = "B" };
        var subject = new Subject { Id = 50, ClassId = allowedClass.Id, Class = allowedClass, Code = "CS101", Name = "Programming" };
        var visible = new Student { Id = 60, UserId = 61, Name = "Visible", Email = "visible@example.test", IsActive = true };
        var hidden = new Student { Id = 70, UserId = 71, Name = "Hidden", Email = "hidden@example.test", IsActive = true };

        db.Users.AddRange(teacherUser,
            new User { Id = visible.UserId, Name = visible.Name, Email = visible.Email, Roll = "Student", IsEmailVerified = true },
            new User { Id = hidden.UserId, Name = hidden.Name, Email = hidden.Email, Roll = "Student", IsEmailVerified = true });
        db.Teachers.Add(teacher);
        db.Courses.Add(course);
        db.Classes.AddRange(allowedClass, otherClass);
        db.Subjects.Add(subject);
        db.Students.AddRange(visible, hidden);
        db.StudentEnrollments.AddRange(
            new StudentEnrollment { StudentId = visible.Id, Student = visible, ClassId = allowedClass.Id, Class = allowedClass },
            new StudentEnrollment { StudentId = hidden.Id, Student = hidden, ClassId = otherClass.Id, Class = otherClass });
        db.TeacherAssignments.Add(new TeacherAssignment { TeacherId = teacher.Id, Teacher = teacher, SubjectId = subject.Id, Subject = subject });
        await db.SaveChangesAsync();

        var result = await new StudentService(db).GetStudentsAsync(new PaginationQueryDto { PageSize = 1 }, teacherUser.Id);

        Assert.Equal(1, result.TotalRecord);
        Assert.Single(result.Data);
    }
}
