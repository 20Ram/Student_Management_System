using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

using CrudOperation.Application.DTOs.Students;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Common;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Api.Controllers.Students
{
  [ApiController]
  [Route("api/[controller]")]
  [Authorize]
  public class TeacherController : ControllerBase
  {
    private readonly AppDbContext _context;
    private readonly IEmailService _emailService;
    private readonly IAcademicAccessService _access;
    public TeacherController(AppDbContext context, IEmailService emailService, IAcademicAccessService access)
    {
      _context = context;
      _emailService = emailService;
      _access = access;
    }

    private int CurrentUserId =>
      int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;

    [HttpGet("dashboard")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> Dashboard(CancellationToken cancellationToken = default)
    {
      var userId = CurrentUserId;
      var assignedStudents = _context.Students
        .AsNoTracking()
        .Where(s => s.IsActive &&
          _context.StudentEnrollments.Any(e =>
            e.StudentId == s.Id && e.IsCurrent &&
            _context.TeacherAssignments.Any(a =>
              a.Teacher.UserId == userId &&
              a.Teacher.IsActive &&
              a.Subject.IsActive &&
              a.Subject.ClassId == e.ClassId)));
      var totalStudent = await assignedStudents.CountAsync(cancellationToken);
      var average_Marks = totalStudent > 0
        ? await assignedStudents.AverageAsync(s => s.Marks, cancellationToken)
        : 0;
      return Ok(new
      {
        message = "Welcome to Teacher Dashboard",
        totalStudent,
        average_Marks
      });
    }

    // [HttpGet("students")]
    // public async Task<IActionResult> GetStudents()
    // {
    //   var students = await _context.Users
    //       .Where(u => u.Roll == "Student" && u.IsEmailVerified == true)
    //       .ToListAsync();

    //   return Ok(students);
    // }

    [HttpGet("students")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> GetStudents()
    {
      var userId = CurrentUserId;

      var students = await _context.StudentEnrollments
        .AsNoTracking()
        .Where(e => e.IsCurrent && e.Student.IsActive &&
          _context.TeacherAssignments.Any(a =>
            a.Teacher.UserId == userId &&
            a.Teacher.IsActive &&
            a.Subject.IsActive &&
            a.Subject.ClassId == e.ClassId))
        .Select(e => new
        {
          e.Student.User!.Id,
          e.Student.User.Email,
          e.Student.User.Name,
          e.Student.User.Roll,
          e.Student.Marks,
          e.Student.User.IsEmailVerified,
          e.Student.User.IsActive
        })
        .Distinct()
        .OrderBy(u => u.Name)
        .ToListAsync();

      return Ok(students);
    }

    [HttpGet("student")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> GetStudent(string email)
    {
      var e = (email ?? "").Trim().ToLowerInvariant();

      var studentId = await _context.Students
        .AsNoTracking()
        .Where(s => s.IsActive && s.User!.Email == e && s.User.Roll == "Student")
        .Select(s => (int?)s.Id)
        .FirstOrDefaultAsync();

      if (studentId == null)
        return NotFound(new { message = "Student not found" });

      if (!await _access.TeacherHasStudentAsync(CurrentUserId, studentId.Value))
        return StatusCode(StatusCodes.Status403Forbidden, new { message = "You are not assigned to this student's class." });

      var data = await _context.Students
        .AsNoTracking()
        .Where(s => s.Id == studentId.Value)
        .Select(s => new
        {
          student = new { s.User!.Id, s.User.Name, s.User.Email, s.User.Roll },
          students = new { s.Age, s.Marks }
        })
        .FirstOrDefaultAsync();

      return Ok(data);
    }

    [HttpGet("teacher-profile")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> Profile()
    {
      var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
      var teacher = await _context.Users
          .Where(u => u.Email == email && u.Roll == "Teacher")
          .Select(u => new
          {
            u.Id,
            u.Name,
            u.Email,
            u.Roll
          }).FirstOrDefaultAsync();
      var teachers = await _context.Teachers
          .Where(t => t.Email == email)
          .Select(t => new
          {
            t.Age,
            t.Department,
          }).FirstOrDefaultAsync();

      if (teacher == null || teachers == null)
      {
        return NotFound(new
        {
          message = "Teacher profile not found"
        });
      }
      return Ok(new
      {
        teacher.Id,
        teacher.Email,
        teacher.Name,
        teacher.Roll,
        teachers.Age,
        teachers.Department
      });
    }

    [HttpPut("Update-student{email}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> UpdateStudent(string email, UpdateStudentDto dto)
    {
      if (string.IsNullOrEmpty(email))
      {
        return NotFound(new
        {
          message = "Email is Not Enterd."
        });
      }

      var normalizedStudentEmail = email.Trim().ToLowerInvariant();
      var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == normalizedStudentEmail && u.IsActive);

      if (user == null)
      {
        return NotFound(new
        {
          message = "Student not found"
        });
      }
      var student = await _context.Students.FirstOrDefaultAsync(s => s.UserId == user.Id && s.IsActive);

      if (student == null)
      {
        return NotFound(new
        {
          message = "Student record not found"
        });
      }

      var isAdmin = User.IsInRole("Admin");
      if (!isAdmin && !await _access.TeacherHasStudentAsync(CurrentUserId, student.Id))
      {
        return StatusCode(StatusCodes.Status403Forbidden, new
        {
          message = "You are not assigned to this student's class."
        });
      }

      if (!isAdmin)
      {
        if (!string.IsNullOrWhiteSpace(dto.Email) &&
            !string.Equals(dto.Email.Trim(), user.Email, StringComparison.OrdinalIgnoreCase))
        {
          return StatusCode(StatusCodes.Status403Forbidden, new
          {
            message = "Teachers cannot change a student's login email."
          });
        }

        if (!string.IsNullOrWhiteSpace(dto.Course))
        {
          return StatusCode(StatusCodes.Status403Forbidden, new
          {
            message = "Teachers are not permitted to modify student courses."
          });
        }
      }

      if (dto.Age.HasValue && (dto.Age.Value < 1 || dto.Age.Value > 120))
      {
        return BadRequest(new { message = "Age must be between 1 and 120." });
      }

      if (dto.Marks.HasValue && (double.IsNaN(dto.Marks.Value) || double.IsInfinity(dto.Marks.Value) || dto.Marks.Value < 0 || dto.Marks.Value > 100))
      {
        return BadRequest(new { message = "Marks must be between 0 and 100." });
      }

      var profileUpdated = false;

      if (!string.IsNullOrWhiteSpace(dto.Name))
      {
        var trimmedName = dto.Name.Trim();
        user.Name = trimmedName;
        student.Name = trimmedName;
        profileUpdated = true;
      }

      if (dto.Age.HasValue)
      {
        student.Age = dto.Age.Value;
        profileUpdated = true;
      }

      if (isAdmin && !string.IsNullOrWhiteSpace(dto.Course))
      {
        var courseInput = dto.Course.Trim();
        var matchedCourse = await _context.Courses.AsNoTracking()
          .FirstOrDefaultAsync(c => c.IsActive && (c.Name == courseInput || c.Code == courseInput.ToUpperInvariant()));
        student.Course = matchedCourse?.Name ?? courseInput;
        student.CourseId = matchedCourse?.Id ?? student.CourseId;
        profileUpdated = true;
      }

      if (isAdmin && !string.IsNullOrWhiteSpace(dto.Email))
      {
        var newEmail = dto.Email.Trim().ToLowerInvariant();
        if (newEmail != user.Email)
        {
          if (await _context.Users.AnyAsync(u => u.Id != user.Id && u.Email == newEmail))
          {
            return Conflict(new { message = "Email is already registered." });
          }
          user.Email = newEmail;
          student.Email = newEmail;
          profileUpdated = true;
        }
      }

      var actorEmail = User.FindFirstValue(ClaimTypes.Email) ?? "System";
      var actorRole = isAdmin ? "Admin" : "Teacher";

      if (dto.Marks.HasValue)
      {
        var previousMarks = student.Marks;
        student.Marks = dto.Marks.Value;
        _context.AuditLogs.Add(new AuditLog
        {
          UserEmail = actorEmail,
          Action = "UPDATE_STUDENT_MARKS",
          Details = $"ActorUserId={CurrentUserId}; Role={actorRole}; TargetStudentId={student.Id}; TargetEmail={student.Email}; PreviousMarks={previousMarks}; NewMarks={student.Marks}",
          Timestamp = DateTime.UtcNow
        });
      }

      if (profileUpdated || !dto.Marks.HasValue)
      {
        _context.AuditLogs.Add(new AuditLog
        {
          UserEmail = actorEmail,
          Action = "UPDATE_STUDENT_PROFILE",
          Details = $"ActorUserId={CurrentUserId}; Role={actorRole}; TargetStudentId={student.Id}; Updated profile for student {student.Email}",
          Timestamp = DateTime.UtcNow
        });
      }

      await _context.SaveChangesAsync();
      return Ok(new
      {
        student = isAdmin
          ? (object)new
          {
            user.Id,
            user.Name,
            user.Email,
            student.Age,
            student.Course,
            student.Marks
          }
          : new
          {
            user.Id,
            user.Name,
            user.Email,
            student.Age,
            student.Marks
          }
      });
    }

    [HttpPut("Update-teacher")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> UpdateTeacher(UpdateTeacherDto dto)
    {
      var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;

      if (string.IsNullOrEmpty(email))
      {
        return Unauthorized(new
        {
          message = "Email claim missing from token"
        });
      }

      var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email);

      if (user == null)
      {
        return NotFound(new
        {
          message = "User not found"
        });
      }
      var teacher = await _context.Teachers.FirstOrDefaultAsync(t => t.UserId == user.Id);

      if (teacher == null)
      {
        return NotFound(new
        {
          message = "Teacher record not found"
        });
      }

      if (!string.IsNullOrWhiteSpace(dto.Name))
      {
        var trimmedName = dto.Name.Trim();
        user.Name = trimmedName;
        teacher.Name = trimmedName;
      }

      if (!string.IsNullOrWhiteSpace(dto.Email))
      {
        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        if (await _context.Users.AnyAsync(u => u.Id != user.Id && u.Email == normalizedEmail))
        {
          return Conflict(new { message = "Email is already registered." });
        }
        user.Email = normalizedEmail;
        teacher.Email = normalizedEmail;
      }

      if (dto.Age.HasValue)
      {
        teacher.Age = dto.Age.Value;
      }

      if (!string.IsNullOrWhiteSpace(dto.Department))
      {
        teacher.Department = dto.Department.Trim();
      }

      _context.AuditLogs.Add(new AuditLog
      {
        UserEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "System",
        Action = "UPDATE_Teacher",
        Details = $"Updated Teacher Profile {teacher.Email}"
      });

      await _context.SaveChangesAsync();
      return Ok(new
      {
        teacher = new
        {
          user.Id,
          user.Name,
          user.Email,
          teacher.Age,
          teacher.Department,
        }
      });
    }
  }
}
