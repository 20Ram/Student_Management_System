using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.Data;
using System.Net.Sockets;

using CrudOperation.Application.DTOs.Auth;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Auth;
using CrudOperation.Application.Services.Common;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Api.Controllers.Auth
{
    [ApiController]
    [Route("api/[controller]")]
    
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IEmailService _emailService;
        private readonly IOtpService _otpService;
        private readonly IJwtService _jwtService;
        private readonly RegistrationCatalogService _catalog;

        public AuthController(
            AppDbContext context,
            IEmailService emailService,
            IOtpService otpService,    
            IJwtService jwtService,
            RegistrationCatalogService catalog)
        {
            _context = context;
            _emailService = emailService;
            _otpService = otpService;
            _jwtService = jwtService;
            _catalog = catalog;
        } 

        [HttpPost("register")]
        [EnableRateLimiting("auth-otp")]
        public async Task<IActionResult> RegisterUser(RegisterRequestDto dto, CancellationToken ct)

        {
            var allowedRoles = new[] { "Student", "Teacher" };

            if (!allowedRoles.Contains(dto.Roll))
            {
               return BadRequest(new
               {
                 message = "Invalid role."
             });
           }
            var email = dto.Email.Trim().ToLowerInvariant();

            if (dto.Roll == "Student" && (!dto.CourseId.HasValue || dto.CourseId <= 0))
                return BadRequest(new { message = "Choose an academic program." });
            if (dto.Roll == "Teacher" && !_catalog.IsValidDepartment(dto.Department))
                return BadRequest(new { message = "Choose a valid department." });

            RegistrationCourseDto? selectedCourse = null;
            int? selectedClassId = null;
            if (dto.Roll == "Student")
            {
                var selection = await _catalog.GetEligibleAsync(dto.CourseId!.Value, ct);
                selectedCourse = selection.Course;
                if (selectedCourse == null)
                    return BadRequest(new { message = "The selected academic program is unavailable." });
                if (dto.ClassId.HasValue && selection.Classes.All(c => c.Id != dto.ClassId.Value))
                    return BadRequest(new { message = "The selected class is unavailable or full. Choose another class." });
                if (!dto.ClassId.HasValue && selection.Classes.Count > 1)
                    return Conflict(new { message = "Choose a class for this program.", code = "class_selection_required", classes = selection.Classes });
                selectedClassId = dto.ClassId ?? selection.Classes.SingleOrDefault()?.Id;
            }

            var existingUser = await _context.Users.FirstOrDefaultAsync(u => u.Email == email, ct);

            if (existingUser != null && (!existingUser.IsActive || existingUser.IsEmailVerified || existingUser.Roll != dto.Roll))
            {
                return BadRequest(new
                {
                    message = "Unable to complete registration for this email. Please sign in or contact support."
                });
            }

            await using var transaction = _context.Database.IsRelational()
                ? await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                : null;
            if (existingUser == null)
            {
                var user = new User
                {
                    Name = dto.Name.Trim(),
                    Email = email,
                    Roll = dto.Roll,
                    IsEmailVerified = false,
                    IsApproved = dto.Roll != "Teacher"
                };

                _context.Users.Add(user);
                if(dto.Roll == "Student")
                {
                    var student = new Student
                    {  
                        User = user,
                        UserId = user.Id,
                        Name = dto.Name.Trim(),
                        Email = user.Email,
                        Age = dto.Age ?? 0,
                        Course = selectedCourse!.Name,
                        CourseId = selectedCourse.Id,
                        Marks = 0

                    };
                    _context.Students.Add(student);
                }

                if (dto.Roll == "Teacher")
                {
                     var teacher = new Teacher
                    {  
                        User = user,
                        UserId = user.Id,
                        Name = dto.Name.Trim(),
                        Email = user.Email,
                        Age = dto.Age ?? 0,
                        Department = dto.Department.Trim()
                    };
                    _context.Teachers.Add(teacher);
                }
                await _context.SaveChangesAsync(ct);
                if (dto.Roll == "Student")
                    _context.RegistrationApplications.Add(new RegistrationApplication
                    {
                        UserId = user.Id,
                        CourseId = selectedCourse!.Id,
                        ClassId = selectedClassId,
                        Status = "PendingVerification"
                    });
            }  
            else
            {
                existingUser.Name = dto.Name.Trim();
                if (dto.Roll == "Student")
                {
                    var student = await _context.Students.SingleOrDefaultAsync(s => s.UserId == existingUser.Id, ct);
                    if (student == null)
                    {
                        student = new Student { UserId = existingUser.Id, Name = existingUser.Name, Email = email };
                        _context.Students.Add(student);
                    }
                    student.Name = existingUser.Name;
                    student.Email = email;
                    student.Course = selectedCourse!.Name;
                    student.CourseId = selectedCourse.Id;
                    student.Marks = 0;
                    var app = await _context.RegistrationApplications.SingleOrDefaultAsync(a => a.UserId == existingUser.Id, ct);
                    if (app == null) _context.RegistrationApplications.Add(new RegistrationApplication { UserId = existingUser.Id, CourseId = selectedCourse.Id, ClassId = selectedClassId });
                    else { app.CourseId = selectedCourse.Id; app.ClassId = selectedClassId; app.Status = "PendingVerification"; }
                }
                else
                {
                    var teacher = await _context.Teachers.SingleOrDefaultAsync(t => t.UserId == existingUser.Id, ct);
                    if (teacher != null) teacher.Department = dto.Department.Trim();
                }
            }

            await _context.SaveChangesAsync(ct);
            if (transaction != null) await transaction.CommitAsync(ct);

            string otp;
            try
            {
                otp = await _otpService.GenerateOtpAsync(email);
            }
            catch (InvalidOperationException ex)
            {
                return StatusCode(StatusCodes.Status429TooManyRequests, new { message = ex.Message });
            }

            try
            {
                await _emailService.SendEmailAsync(
                    email,
                    "Student Management System - Email Verification",
                    $"""
                    Hello {dto.Name},

                    Your OTP is: {otp}

                    This OTP will expire in 5 minutes.

                    Please do not share this OTP with anyone.

                    Regards,
                    Student Management System
                    """
                );
            }
            catch (Exception ex) when (ex is SocketException or IOException || ex.GetType().FullName?.StartsWith("MailKit.", StringComparison.Ordinal) == true)
            {
                await _otpService.InvalidateActiveOtpsAsync(email);
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new
                {
                    message = "The verification email service is temporarily unavailable. Please try sending the code again."
                });
            }

            return Ok(new
            {
                message = "OTP sent successfully to your email."
            });
        }

        [HttpPost("verify-otp")]
        [EnableRateLimiting("auth-verify")]
        public async Task<IActionResult> VerifyOtp(VerifyOtpDto dto, CancellationToken ct)
        {
            var email = dto.Email.Trim().ToLowerInvariant();

            var isValid = await _otpService.VerifyOtpAsync(
                email,
                dto.Otp.Trim()
            );

            if (!isValid)
            {
                return BadRequest(new
                {
                    message = "Invalid or expired OTP."
                });
            }

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email, ct);

            if (user == null)
            {
                return BadRequest(new
                {
                    message = "User not found."
                });
            }

            if (!user.IsActive)
                return BadRequest(new { message = "Account is inactive." });
            if (user.IsEmailVerified)
                return Ok(new { message = "This registration has already been verified." });
            await using var transaction = _context.Database.IsRelational()
                ? await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                : null;
            user.IsEmailVerified = true;
            string status = "Verified";
            var application = await _context.RegistrationApplications.SingleOrDefaultAsync(a => a.UserId == user.Id, ct);
            if (application != null)
            {
                application.VerifiedAtUtc = DateTime.UtcNow;
                status = "PendingPlacement";
                if (application.ClassId.HasValue)
                {
                    var cls = await _context.Classes
                        .Include(c => c.Course)
                        .FirstOrDefaultAsync(c => c.Id == application.ClassId.Value && c.IsActive && c.Course.IsActive, ct);
                    var count = cls == null ? 0 : await _context.StudentEnrollments.CountAsync(e => e.ClassId == cls.Id && e.IsCurrent, ct);
                    var current = await _context.StudentEnrollments.FirstOrDefaultAsync(e => e.Student.UserId == user.Id && e.IsCurrent, ct);
                    if (cls != null && (cls.Capacity == null || count < cls.Capacity) && current == null)
                    {
                        var student = await _context.Students.SingleAsync(s => s.UserId == user.Id, ct);
                        _context.StudentEnrollments.Add(new StudentEnrollment
                        {
                            StudentId = student.Id,
                            ClassId = cls.Id,
                            IsCurrent = true,
                            CurrentEnrollmentKey = student.Id.ToString()
                        });
                        application.Status = "Enrolled";
                        application.PlacedAtUtc = DateTime.UtcNow;
                        status = "Enrolled";
                    }
                    else
                    {
                        application.ClassId = null;
                    }
                }
                application.Status = status;
                _context.AuditLogs.Add(new AuditLog
                {
                    UserEmail = email,
                    Action = status == "Enrolled" ? "REGISTRATION_ENROLLED" : "REGISTRATION_VERIFIED",
                    Details = status == "Enrolled" ? "Student registration verified and enrolled." : "Student registration verified; admin placement required."
                });
            }
            await _context.SaveChangesAsync(ct);
            if (transaction != null) await transaction.CommitAsync(ct);

            return Ok(new
            {
                message = status == "Enrolled" ? "Registration successful. You have been enrolled." : "Email verified. An administrator must place you in a class."
            });
        }

        [HttpPost("resend-registration-otp")]
        [EnableRateLimiting("auth-otp")]
        public async Task<IActionResult> ResendRegistrationOtp(ResendOtpDto dto, CancellationToken ct)
        {
            var email = dto.Email.Trim().ToLowerInvariant();
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email && u.IsActive, ct);
            if (user == null || user.IsEmailVerified)
                return Ok(new { message = "If a pending registration exists for this email, a new verification code was sent." });

            string otp;
            try
            {
                otp = await _otpService.GenerateOtpAsync(email);
            }
            catch (InvalidOperationException ex)
            {
                return StatusCode(StatusCodes.Status429TooManyRequests, new { message = ex.Message });
            }

            try
            {
                await _emailService.SendEmailAsync(email, "Student Management System - Email Verification", $"Your OTP is: {otp}");
            }
            catch (Exception ex) when (ex is SocketException or IOException || ex.GetType().FullName?.StartsWith("MailKit.", StringComparison.Ordinal) == true)
            {
                await _otpService.InvalidateActiveOtpsAsync(email);
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new
                {
                    message = "The verification email service is temporarily unavailable. Please try again."
                });
            }
            return Ok(new { message = "If a pending registration exists for this email, a new verification code was sent." });
        }
        [HttpPost("Login")]
        [EnableRateLimiting("auth-otp")]
        public async Task<IActionResult> LoginUser(LoginRequestDto dto)
        {
           var email = dto.Email.Trim().ToLowerInvariant();
           var user = await _context.Users.FirstOrDefaultAsync(u=> u.Email == email);
           const string genericLoginResponse = "If an eligible account exists for this email, a login OTP has been sent.";
           if (user == null || !user.IsActive || !user.IsEmailVerified || (user.Roll == "Teacher" && !user.IsApproved))
           {
               return Ok(new { message = genericLoginResponse });
           }

           string otp;
           try
           {
               otp = await _otpService.GenerateOtpAsync(email);
           }
           catch (InvalidOperationException ex)
           {
               return StatusCode(StatusCodes.Status429TooManyRequests, new { message = ex.Message });
           }

           try
           {
               await _emailService.SendEmailAsync(
                    email,
                    "Student Management System - Email Verification",
                    $"""
                    Hello {user.Name},

                    Your OTP is: {otp}

                    This OTP will expire in 5 minutes.

                    Please do not share this OTP with anyone.

                    Regards,
                    Student Management System
                    """
                );
           }
           catch (Exception ex) when (ex is SocketException or IOException || ex.GetType().FullName?.StartsWith("MailKit.", StringComparison.Ordinal) == true)
           {
               await _otpService.InvalidateActiveOtpsAsync(email);
               return StatusCode(StatusCodes.Status503ServiceUnavailable, new
               {
                   message = "The verification email service is temporarily unavailable. Please try again."
               });
           }

            return Ok(new
            {
                message = genericLoginResponse
            }); 
        }
        [HttpPost("verify-Login")]
        [EnableRateLimiting("auth-verify")]
        public async Task<IActionResult> VerifyLogin(VerifyOtpDto dto)
        {
        var email = dto.Email.Trim().ToLowerInvariant();
        var isValid = await _otpService.VerifyOtpAsync(
            email,
            dto.Otp.Trim()
        );
        if (!isValid)
        {
          return BadRequest(new
          {
            message = "Invalid or expired OTP."
          });
        }
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user == null || !user.IsActive || !user.IsEmailVerified || (user.Roll == "Teacher" && !user.IsApproved))
        {
            return BadRequest(new
            {
                message = "Invalid or expired OTP."
            });
        }
        var token = _jwtService.GenerateToken(user);
        return Ok(new LoginResponseDto
        {
          UserId = user.Id,
          Email = user.Email,
          Name = user.Name,
          Roll = user.Roll,
          Token = token
        });
        }
    }
}

