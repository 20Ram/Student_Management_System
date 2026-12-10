using CrudOperation.Data;
using CrudOperation.DTOs;
using CrudOperation.Service;
using CrudOperation.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
namespace CrudOperation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IEmailService _emailService;
        private readonly IOtpService _otpService;
        private readonly ILogger<AdminController> _logger;
        public AdminController(AppDbContext context, IEmailService emailService, IOtpService otpService, ILogger<AdminController> logger)
        {
            _context = context;
            _emailService = emailService;
            _otpService = otpService;
            _logger = logger;
        }

        [HttpGet("dashboard")]
        public IActionResult Dashboard()
        {
            var totalStudent = _context.Users.Count(u => u.Roll == "Student");

            var reportAverage = _context.Users
                                    .Where(u => u.Roll == "Student" && u.Student != null)
                                    .Average(u => (double?)u.Student!.Marks) ?? 0;

            var totalTeacher = _context.Users.Count(u => u.Roll == "Teacher");

            return Ok(new
            {
                message = "Welcome to Admin Dashboard",
                totalStudent,
                reportAverage,
                totalTeacher
            });
        }

        [HttpGet("user")]
        public async Task<IActionResult> GetUsers()
        {

            var users = await _context.Users
                      .Select(u => new
                      {
                          u.Id,
                          u.Email,
                          u.Name,
                          u.Roll,
                          u.IsEmailVerified
                      })
                      .Where(u => u.IsEmailVerified == true)
                      .ToListAsync();
            return Ok(users);
        }

        [HttpGet("teachers")]
        public async Task<IActionResult> GetTeachers()
        {
            var teachers = await _context.Users
                .Where(u => u.Roll == "Teacher" && u.IsEmailVerified == true)
                .ToListAsync();

            return Ok(teachers);
        }

        [HttpGet("students")]
        public async Task<IActionResult> GetStudents()
        {
            var students = await _context.Users
                .Where(u => u.Roll == "Student" && u.IsEmailVerified == true)
                .ToListAsync();

            return Ok(students);
        }

        [HttpGet("teacher-records")]
        public async Task<IActionResult> GetTeacherRecords(CancellationToken cancellationToken) =>
            Ok(await _context.Teachers.AsNoTracking()
                .Where(t => t.IsActive && t.User != null && t.User.IsActive && t.User.IsEmailVerified && t.User.Roll == "Teacher")
                .OrderBy(t => t.Name)
                .Select(t => new { t.Id, t.UserId, t.Name, t.Email, t.Department, t.Age, t.IsActive })
                .ToListAsync(cancellationToken));

        [HttpPut("change-role/{id}")]
        public async Task<IActionResult> ChangeRole(
            int id,
            UpdateRoledto dto)
        {
            var user = await _context.Users.FindAsync(id);

            if (user == null)
            {
                return NotFound(new
                {
                    message = "User not found"
                });
            }

            if (int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var currentUserId) && currentUserId == id)
                return BadRequest(new { message = "Administrators cannot change their own role." });

            var allowedRoles = new[] { "Admin", "Teacher", "Student" };

            if (!allowedRoles.Contains(dto.Roll))
            {
                return BadRequest(new
                {
                    message = "Invalid role"
                });
            }

            user.Roll = dto.Roll;
            if (dto.Roll == "Student" && !await _context.Students.AnyAsync(s => s.UserId == id))
                _context.Students.Add(new Student { UserId = id, Name = user.Name, Email = user.Email });
            if (dto.Roll == "Teacher" && !await _context.Teachers.AnyAsync(t => t.UserId == id))
                _context.Teachers.Add(new Teacher { UserId = id, Name = user.Name, Email = user.Email, Department = "Not submitted" });
            _context.AuditLogs.Add(new AuditLog
            {
                UserEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "System",
                Action = "UPDATE_Roll",
                Details = $"Updated Roll {user.Email}"
            });

            await _context.SaveChangesAsync();

            // The database mutation is authoritative. Email delivery is a
            // follow-up notification and must never happen before commit.
            if (!string.IsNullOrEmpty(user.Email))
            {
                try
                {
                    await _emailService.SendEmailAsync(
                        user.Email,
                        "Student Management System - Role Updated",
                        $"Hello {user.Name},\n\nYour role has been updated by an administrator. Your current role is: {user.Roll}.\n\nRegards,\nStudent Management System");
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Role update email failed for user {UserId}; role update was committed.", user.Id);
                }
            }

            return Ok(new
            {
                message = "Role updated successfully",
                userId = user.Id,
                role = user.Roll
            });
        }
        [HttpDelete("Delete-User{id}")]
        public async Task<IActionResult> DeleteUser(int id)
        {
            var removeUser = _context.Users.FirstOrDefault(s => s.Id == id);
            if (removeUser == null)
            {
                return NotFound(removeUser);
            }
            removeUser.IsEmailVerified = false;
            removeUser.IsActive = false;
            _context.AuditLogs.Add(new AuditLog
            {
                UserEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "System",
                Action = "Delete_User",
                Details = $"Delete User {removeUser.Email}"
            });
            await _context.SaveChangesAsync();
            return Ok(removeUser);
        }

        [HttpPost("create-student")]
        public async Task<IActionResult> CreateUser(CreateStudentDto dto)
        {
            var allowedRoles = new[] { "Student" };

            if (!allowedRoles.Contains(dto.Roll))
            {
                return BadRequest(new
                {
                    message = "Invalid role."
                });
            }
            var email = dto.Email.Trim().ToLowerInvariant();

            var existingUser = await _context.Users
                .FirstOrDefaultAsync(u => u.Email == email);

            if (existingUser != null)
            {
                return BadRequest(new
                {
                    message = "Email is already registered."
                });
            }

            if (existingUser == null)
            {
                var user = new User
                {
                    Name = dto.Name.Trim(),
                    Email = email,
                    Roll = dto.Roll,
                    IsEmailVerified = true
                };

                _context.Users.Add(user);
                await _context.SaveChangesAsync();
                if (dto.Roll == "Student")
                {
                    var student = new Student
                    {
                        UserId = user.Id,
                        Name = dto.Name.Trim(),
                        Email = user.Email,
                        Age = dto.Age,
                        Course = dto.Course,
                        Marks = dto.Marks
                    };
                    _context.Students.Add(student);
                    await _context.SaveChangesAsync();
                }

            }
            else
            {
                existingUser.Name = dto.Name.Trim();
                await _context.SaveChangesAsync();
            }

            return Ok(new
            {
                message = "Student created successfully."
            });
        }

        [HttpPost("create-teacher")]
        public async Task<IActionResult> Createteacher(CreateTeacherDto dto)
        {
            var allowedRoles = new[] { "Teacher" };

            if (!allowedRoles.Contains(dto.Roll))
            {
                return BadRequest(new
                {
                    message = "Invalid role."
                });
            }
            var email = dto.Email.Trim().ToLowerInvariant();

            var existingUser = await _context.Users
                .FirstOrDefaultAsync(u => u.Email == email);

            if (existingUser != null)
            {
                return BadRequest(new
                {
                    message = "Email is already registered."
                });
            }

            if (existingUser == null)
            {
                var user = new User
                {
                    Name = dto.Name.Trim(),
                    Email = email,
                    Roll = dto.Roll,
                    IsEmailVerified = true
                };

                _context.Users.Add(user);
                await _context.SaveChangesAsync();

                if (dto.Roll == "Teacher")
                {
                    var teacher = new Teacher
                    {
                        UserId = user.Id,
                        Name = dto.Name.Trim(),
                        Email = email,
                        Age = dto.Age,
                        Department = dto.Department
                    };
                    _context.Teachers.Add(teacher);
                    await _context.SaveChangesAsync();
                }
            }
            else
            {
                existingUser.Name = dto.Name.Trim();
                await _context.SaveChangesAsync();
            }

            return Ok(new
            {
                message = "Teacher created successfully."
            });
        }

        [HttpGet("audit-logs")]
        public async Task<IActionResult> GetAuditLogs([FromQuery] int limit = 50)
        {
            if (limit is < 1 or > 500)
                return BadRequest(new { message = "Limit must be between 1 and 500." });

            var logs = await _context.AuditLogs
                .OrderByDescending(l => l.Timestamp)
                .Take(limit)
                .ToListAsync();

            return Ok(logs);
        }
    }
}
