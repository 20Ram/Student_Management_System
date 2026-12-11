using Microsoft.EntityFrameworkCore;

using CrudOperation.Application.DTOs.Common;
using CrudOperation.Application.DTOs.Students;
using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Application.Services.Students
{
    public class StudentService : IStudentService
    {
        private readonly AppDbContext _context;

        public StudentService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<object?> UpdateAsync(UpdateStudentDto dto,string email)
        {
            if (dto.Marks.HasValue || !string.IsNullOrWhiteSpace(dto.Course))
                throw new UnauthorizedAccessException("Students are not permitted to modify academic marks or courses.");
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Email == email);

            if (user == null)
                return null;

            var student = await _context.Students
                .FirstOrDefaultAsync(s => s.UserId == user.Id);

            if (student == null)
                return null;

            if (!string.IsNullOrWhiteSpace(dto.Name))
            {
                user.Name = dto.Name;
                student.Name = dto.Name;
            }

            if (!string.IsNullOrWhiteSpace(dto.Email))
            {
                var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
                if (await _context.Users.AnyAsync(u => u.Id != user.Id && u.Email == normalizedEmail))
                    throw new ArgumentException("Email is already registered.");
                user.Email = normalizedEmail;
                student.Email = normalizedEmail;
            }

            if (dto.Age.HasValue)
            {
                student.Age = dto.Age.Value;
            }

            await _context.SaveChangesAsync();

            return new
            {
                student = new
                {
                    user.Id,
                    user.Name,
                    user.Email,
                    student.Age,
                    student.Course,
                    student.Marks
                }
            };
        }

        public async Task<object?> GetProfileAsync(
            string email)
        {
            var student = await _context.Users
                .Where(u => u.Email == email && u.Roll == "Student")
                .Select(u => new
                {
                    u.Id,
                    u.Name,
                    u.Email,
                    u.Roll
                })
                .FirstOrDefaultAsync();

            if (student == null)
                return null;
            
            var studentDetails = await _context.Students
                .Where(s => s.Email == email)
                .Select(s => new
                {
                    StudentId = s.Id,
                    s.Age,
                    Course = _context.StudentEnrollments
                                     .Where(e => e.StudentId == s.Id && e.IsCurrent)
                                     .Select(e => e.Class.Course.Name)
                                     .FirstOrDefault() ?? s.Course,
                    s.Marks
                })
                .FirstOrDefaultAsync();

            if (studentDetails == null)
                return null;

            return new
            {
                student.Id,
                student.Email,
                student.Name,
                student.Roll,
                studentDetails.StudentId,
                studentDetails.Age,
                studentDetails.Course,
                studentDetails.Marks
            };
        }
        public async Task<PaginatedResponseDto<object>> GetStudentsAsync(PaginationQueryDto query, int? teacherUserId = null, CancellationToken cancellationToken = default)
        {
     
          if (query.PageNumber < 1)
          {
            query.PageNumber = 1;
          }
    
          if (query.PageSize < 1)
          {
            query.PageSize = 10;
          }

          if (query.PageSize > 100)
          {
            query.PageSize = 100;
          }

          var studentsQuery = _context.Students
            .AsNoTracking()
            .Where(s => s.IsActive && s.User != null && s.User.IsActive);

          // Authorization is part of the query so it is applied before search,
          // count, ordering, and pagination. A teacher can only see students
          // enrolled in a class for which they have an active subject assignment.
          if (teacherUserId.HasValue)
          {
            studentsQuery = studentsQuery.Where(s => _context.StudentEnrollments.Any(e =>
                e.StudentId == s.Id && e.IsCurrent &&
                _context.TeacherAssignments.Any(a =>
                    a.Teacher.UserId == teacherUserId.Value &&
                    a.Teacher.IsActive && a.Subject.IsActive &&
                    a.Subject.ClassId == e.ClassId)));
          }
 
          if (!string.IsNullOrWhiteSpace(query.Search))
          {
            var search = query.Search.Trim();

            studentsQuery = teacherUserId.HasValue
              ? studentsQuery.Where(s => s.Name.Contains(search) || s.Email.Contains(search))
              : studentsQuery.Where(s => s.Name.Contains(search) || s.Email.Contains(search) || s.Course.Contains(search));
          }
 
          query.SortBy = query.SortBy?.ToLowerInvariant() ?? "id";
          query.SortOrder = query.SortOrder?.ToLowerInvariant() ?? "asc";

          if (query.SortBy == "name")
          {
            studentsQuery = query.SortOrder == "desc"? studentsQuery.OrderByDescending(s => s.Name): studentsQuery.OrderBy(s => s.Name);
          }
          else if (query.SortBy == "email")
          {
            studentsQuery = query.SortOrder == "desc"? studentsQuery.OrderByDescending(s => s.Email): studentsQuery.OrderBy(s => s.Email);
          }
          else if (query.SortBy == "age")
          {
            studentsQuery = query.SortOrder == "desc" ? studentsQuery.OrderByDescending(s => s.Age): studentsQuery.OrderBy(s => s.Age);
          }
          else if (query.SortBy == "marks")
          {
            studentsQuery = query.SortOrder == "desc" ? studentsQuery.OrderByDescending(s => s.Marks): studentsQuery.OrderBy(s => s.Marks);
          }
          else
          {
            studentsQuery = query.SortOrder == "desc" ? studentsQuery.OrderByDescending(s => s.Id): studentsQuery.OrderBy(s => s.Id);
          }
 
          var totalRecord = await studentsQuery.CountAsync(cancellationToken);
 
          var students = teacherUserId.HasValue
            ? await studentsQuery
                .Skip((query.PageNumber - 1) * query.PageSize)
                .Take(query.PageSize)
                .Select(s => (object)new
                {
                  s.Id,
                  s.Name,
                  s.Email,
                  s.Age,
                  s.Marks
                })
                .ToListAsync(cancellationToken)
            : await studentsQuery
                .Skip((query.PageNumber - 1) * query.PageSize)
                .Take(query.PageSize)
                .Select(s => (object)new
                {
                  s.Id,
                  s.Name,
                  s.Email,
                  s.Age,
                  Course = _context.StudentEnrollments
                            .Where(e => e.StudentId == s.Id && e.IsCurrent)
                            .Select(e => e.Class.Course.Name)
                            .FirstOrDefault() ?? s.Course,
                  s.Marks
                })
                .ToListAsync(cancellationToken);
 

          var totalPage = (int)Math.Ceiling((double)totalRecord / query.PageSize);

          return new PaginatedResponseDto<object>
          {
             Data = students,
             PageNumber = query.PageNumber,
             PageSize = query.PageSize,
             TotalRecord = totalRecord,
             TotalPage = totalPage
          };
        }
    }
}
