using Microsoft.EntityFrameworkCore;

using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Application.Services.Assistant
{
    public class ChatDataService : IChatDataService
    {
        private readonly AppDbContext _context;

        public ChatDataService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<string> GetStudentContextAsync(
            string userId)
        {
            if (!int.TryParse(userId, out int id))
            {
                return "The authenticated user ID is invalid.";
            }

            var student = await _context.Students
                .AsNoTracking()
                .Where(s => s.UserId == id)
                .Select(s => new
                {
                    s.Name,
                    s.Email,
                    s.Age,
                    s.Course,
                    s.IsActive,
                    s.Marks
                })
                .FirstOrDefaultAsync();

            if (student == null)
            {
                return "No student profile was found for this account.";
            }

            return $"""
                Authorized student profile:
                Name: {student.Name}
                Email: {student.Email}
                Age: {student.Age}
                Course: {student.Course}
                Active: {student.IsActive}
                Marks: {student.Marks}
                """;
        }

        public async Task<string> GetCourseContextAsync(
            string userId,
            string role)
        {
            if (!int.TryParse(userId, out int id))
            {
                return "The authenticated user ID is invalid.";
            }

            if (role.Equals(
                "Student", StringComparison.OrdinalIgnoreCase))
            {
                var enrollment = await _context.StudentEnrollments
                    .AsNoTracking()
                    .Where(e => e.Student.UserId == id && e.IsCurrent && e.Class.IsActive)
                    .Select(e => new
                    {
                        StudentName = e.Student.Name,
                        CourseName = e.Class.Course.Name,
                        e.Class.Semester,
                        e.Class.Section,
                        e.Class.AcademicYear,
                        Subjects = e.Class.Subjects.Where(s => s.IsActive).Select(s => s.Name).ToList()
                    })
                    .FirstOrDefaultAsync();

                if (enrollment != null)
                {
                    return $"""
                        Authorized course information:
                        Student: {enrollment.StudentName}
                        Course: {enrollment.CourseName}
                        Class: Semester {enrollment.Semester}, Section {enrollment.Section} ({enrollment.AcademicYear})
                        Subjects: {(enrollment.Subjects.Count == 0 ? "None yet" : string.Join(", ", enrollment.Subjects))}
                        """;
                }

                var student = await _context.Students
                    .AsNoTracking()
                    .Where(s => s.UserId == id)
                    .Select(s => new
                    {
                        s.Name,
                        s.Course,
                        s.IsActive
                    })
                    .FirstOrDefaultAsync();

                if (student == null)
                {
                    return "No student course information was found.";
                }

                return $"""
                    Authorized course information:
                    Student: {student.Name}
                    Course: {student.Course}
                    Active: {student.IsActive}
                    Status: Not currently enrolled in an active class.
                    """;
            }

            if (role.Equals(
                "Teacher", StringComparison.OrdinalIgnoreCase))
            {
                var teacher = await _context.Teachers
                    .AsNoTracking()
                    .Where(t => t.UserId == id && t.IsActive)
                    .Select(t => new
                    {
                        t.Name,
                        t.Department,
                        t.IsActive
                    })
                    .FirstOrDefaultAsync();

                if (teacher == null)
                {
                    return "No teacher profile was found for this account.";
                }

                var assignments = await _context.TeacherAssignments
                    .AsNoTracking()
                    .Where(a => a.Teacher.UserId == id && a.Teacher.IsActive && a.Subject.IsActive && a.Subject.Class.IsActive)
                    .Select(a => new
                    {
                        SubjectCode = a.Subject.Code,
                        SubjectName = a.Subject.Name,
                        a.Subject.Class.Semester,
                        a.Subject.Class.Section,
                        a.Subject.Class.AcademicYear
                    })
                    .ToListAsync();

                var list = assignments.Count == 0
                    ? "No active subject assignments."
                    : string.Join("; ", assignments.Select(a => $"{a.SubjectCode} {a.SubjectName} (Sem {a.Semester} Sec {a.Section}, {a.AcademicYear})"));

                return $"""
                    Authorized teacher information:
                    Teacher: {teacher.Name}
                    Department: {teacher.Department}
                    Active: {teacher.IsActive}
                    Assigned subjects and classes: {list}
                    """;
            }

            if (role.Equals(
                "Admin", StringComparison.OrdinalIgnoreCase))
            {
                var courses = await _context.Courses
                    .AsNoTracking()
                    .Where(c => c.IsActive)
                    .OrderBy(c => c.Name)
                    .Select(c => $"{c.Code} - {c.Name}")
                    .ToListAsync();

                return "Active courses: " +
                    (courses.Count == 0
                        ? "No active courses found."
                        : string.Join(", ", courses));
            }

            return "Course information is unavailable for this role.";
        }

        public async Task<string> GetStudentStatisticsAsync(
            string userId,
            string role)
        {
            bool isAdmin = role.Equals(
                "Admin", StringComparison.OrdinalIgnoreCase);

            bool isTeacher = role.Equals(
                "Teacher", StringComparison.OrdinalIgnoreCase);

            if (!isAdmin && !isTeacher)
            {
                return "Student statistics are not available for this role.";
            }

            if (isTeacher)
            {
                if (!int.TryParse(userId, out int teacherUserId))
                {
                    return "The authenticated user ID is invalid.";
                }

                var assignedStudentCount = await _context.StudentEnrollments
                    .Where(e => e.IsCurrent && e.Student.IsActive &&
                        _context.TeacherAssignments.Any(a =>
                            a.Teacher.UserId == teacherUserId &&
                            a.Teacher.IsActive &&
                            a.Subject.IsActive &&
                            a.Subject.ClassId == e.ClassId))
                    .Select(e => e.StudentId)
                    .Distinct()
                    .CountAsync();

                var assignedClassCount = await _context.TeacherAssignments
                    .Where(a => a.Teacher.UserId == teacherUserId && a.Teacher.IsActive && a.Subject.IsActive && a.Subject.Class.IsActive)
                    .Select(a => a.Subject.ClassId)
                    .Distinct()
                    .CountAsync();

                return $"""
                    Authorized teacher-scoped student statistics:
                    Assigned students: {assignedStudentCount}
                    Assigned classes: {assignedClassCount}
                    """;
            }

            var totalStudents = await _context.Students.CountAsync();

            var activeStudents = await _context.Students
                .CountAsync(s => s.IsActive);

            var inactiveStudents = totalStudents - activeStudents;

            var averageMarks = activeStudents > 0
                ? await _context.Students.Where(s => s.IsActive).AverageAsync(s => s.Marks)
                : 0;

            return $"""
                Student statistics:
                Total students: {totalStudents}
                Active students: {activeStudents}
                Inactive students: {inactiveStudents}
                Average marks (active students): {averageMarks:F2}

                These statistics were calculated from the Students table.
                """;
        }

        public async Task<string> GetDocumentContextAsync(
            string userId,
            string role)
        {
            if (!int.TryParse(userId, out int id))
            {
                return "The authenticated user ID is invalid.";
            }

            IQueryable<CrudOperation.Domain.Entities.Document> query =
                _context.Documents.AsNoTracking();

            if (role.Equals("Student",
                StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(d =>
                    d.student != null &&
                    d.student.UserId == id);
            }
            else if (role.Equals("Admin",
                StringComparison.OrdinalIgnoreCase))
            {
            }
            else if (role.Equals("Teacher",
                StringComparison.OrdinalIgnoreCase))
            {
                var studentIds = await _context.StudentEnrollments
                    .Where(e => e.IsCurrent && e.Student.IsActive &&
                        _context.TeacherAssignments.Any(a =>
                            a.Teacher.UserId == id &&
                            a.Teacher.IsActive &&
                            a.Subject.IsActive &&
                            a.Subject.ClassId == e.ClassId))
                    .Select(e => e.StudentId)
                    .Distinct()
                    .ToListAsync();
                query = query.Where(d => studentIds.Contains(d.StudentId));
            }
            else
            {
                return "Document access is not available for this role.";
            }

            var documents = await query
                .OrderByDescending(d => d.UploadedAt)
                .Select(d => new
                {
                    d.FileName,
                    d.ContentType,
                    d.FileSize,
                    d.UploadedAt
                })
                .Take(50)
                .ToListAsync();

            if (documents.Count == 0)
            {
                return "No authorized documents were found.";
            }

            return "Authorized document list:\n" +
                string.Join("\n", documents.Select(d =>
                    $"File: {d.FileName}; " +
                    $"Type: {d.ContentType}; " +
                    $"Size: {d.FileSize} bytes; " +
                    $"Uploaded: {d.UploadedAt:yyyy-MM-dd HH:mm}"));
        }

        public async Task<string> GetFeeContextAsync(string studentId)
        {
            if (!int.TryParse(studentId, out int id))
            {
                return "The authenticated student ID is invalid.";
            }

            var fees = await _context.StudentFees
                .AsNoTracking()
                .Where(f => f.Student.UserId == id)
                .Select(f => new
                {
                    f.PaidAmount,
                    f.TotalAmount,
                    f.DueDate,
                    f.Title,
                })
                .ToListAsync(); 

            if (fees.Count == 0)
            {
                return "No fee details were found for this account.";
            }

            var feeDetailsList = fees.Select(f => $"""
                - Title: {f.Title}
                Paid Amount: {f.PaidAmount}
                Total Amount: {f.TotalAmount}
                Due Date: {f.DueDate:yyyy-MM-dd}
                """);

            return "Authorized student Fee Details:\n" + string.Join("\n", feeDetailsList);
        }

        public async Task<string> GetAttendanceContextAsync(string userId, string role)
        {
            if (!int.TryParse(userId, out int id))
                return "The authenticated user ID is invalid.";

            if (role.Equals("Student", StringComparison.OrdinalIgnoreCase))
            {
                var studentId = await _context.Students
                    .Where(s => s.UserId == id && s.IsActive)
                    .Select(s => (int?)s.Id)
                    .FirstOrDefaultAsync();
                if (studentId == null)
                    return "No student record was found for this account.";

                var records = await _context.AttendanceRecords
                    .AsNoTracking()
                    .Where(r => r.StudentId == studentId.Value)
                    .OrderByDescending(r => r.AttendanceDate)
                    .Select(r => new { r.AttendanceDate, r.IsPresent })
                    .ToListAsync();

                var total = records.Count;
                var present = records.Count(r => r.IsPresent);
                var pct = total == 0 ? 0 : Math.Round(100d * present / total, 2);
                var recent = string.Join(", ", records.Take(5).Select(r => $"{r.AttendanceDate:yyyy-MM-dd}: {(r.IsPresent ? "Present" : "Absent")}"));
                return $"""
                    Authorized student attendance summary:
                    Total recorded days: {total}
                    Present days: {present}
                    Attendance percentage: {pct}%
                    Recent records: {(string.IsNullOrEmpty(recent) ? "None" : recent)}
                    """;
            }

            if (role.Equals("Teacher", StringComparison.OrdinalIgnoreCase))
            {
                var classes = await _context.TeacherAssignments
                    .AsNoTracking()
                    .Where(a => a.Teacher.UserId == id && a.Teacher.IsActive && a.Subject.IsActive && a.Subject.Class.IsActive)
                    .Select(a => new { a.Subject.ClassId, a.Subject.Class.Semester, a.Subject.Class.Section, a.Subject.Class.AcademicYear })
                    .Distinct()
                    .ToListAsync();
                return classes.Count == 0
                    ? "You have no assigned classes for recording attendance."
                    : "You can record and view attendance on the Attendance screen for your assigned classes: " +
                      string.Join("; ", classes.Select(c => $"Sem {c.Semester} Sec {c.Section} ({c.AcademicYear})"));
            }

            if (role.Equals("Admin", StringComparison.OrdinalIgnoreCase))
            {
                var totalRecords = await _context.AttendanceRecords.CountAsync();
                return $"Total attendance records in the system: {totalRecords}. Administrators can view and record attendance for any active class on the Attendance screen.";
            }

            return "Attendance information is unavailable for this role.";
        }

        public async Task<string> GetClassContextAsync(string userId, string role)
        {
            if (!int.TryParse(userId, out int id))
                return "The authenticated user ID is invalid.";

            if (role.Equals("Student", StringComparison.OrdinalIgnoreCase))
                return await GetCourseContextAsync(userId, role);

            if (role.Equals("Teacher", StringComparison.OrdinalIgnoreCase))
            {
                var classes = await _context.TeacherAssignments
                    .AsNoTracking()
                    .Where(a => a.Teacher.UserId == id && a.Teacher.IsActive && a.Subject.IsActive && a.Subject.Class.IsActive)
                    .Select(a => new
                    {
                        a.Subject.Class.Semester,
                        a.Subject.Class.Section,
                        a.Subject.Class.AcademicYear,
                        SubjectName = a.Subject.Name,
                        StudentCount = a.Subject.Class.StudentEnrollments.Count(e => e.IsCurrent && e.Student.IsActive)
                    })
                    .ToListAsync();
                return classes.Count == 0
                    ? "No active classes are currently assigned to you."
                    : "Assigned classes:\n" + string.Join("\n", classes.Select(c =>
                        $"- Sem {c.Semester} Sec {c.Section} ({c.AcademicYear}), Subject: {c.SubjectName}, Enrolled students: {c.StudentCount}"));
            }

            if (role.Equals("Admin", StringComparison.OrdinalIgnoreCase))
            {
                var classCount = await _context.Classes.CountAsync(c => c.IsActive && c.Course.IsActive);
                var enrollmentCount = await _context.StudentEnrollments.CountAsync(e => e.IsCurrent && e.Student.IsActive);
                return $"Active classes: {classCount}. Current active student enrollments: {enrollmentCount}.";
            }

            return "Class information is unavailable for this role.";
        }
    }
}
