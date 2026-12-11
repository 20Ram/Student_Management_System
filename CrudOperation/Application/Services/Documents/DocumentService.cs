using CrudOperation.Application.DTOs.Documents;
using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
namespace CrudOperation.Application.Services.Documents
{
  public class DocumentService : IDocumentService
  {
    private readonly AppDbContext _context;
    private readonly IWebHostEnvironment _environment;
    private readonly IAcademicAccessService _academicAccess;

    public DocumentService(
      AppDbContext context,
      IWebHostEnvironment environment,
      IAcademicAccessService academicAccess)
    {
      _context = context;
      _environment = environment;
      _academicAccess = academicAccess;
    }

    private async Task EnsureStudentAccessAsync(Student student, int userId, string roll)
    {
      if (roll.Equals("Student", StringComparison.OrdinalIgnoreCase) && student.UserId != userId)
        throw new UnauthorizedAccessException("Students can only access their own documents.");

      if (roll.Equals("Teacher", StringComparison.OrdinalIgnoreCase) &&
          !await _academicAccess.TeacherHasStudentAsync(userId, student.Id))
        throw new UnauthorizedAccessException("Teachers can only access documents for their assigned students.");

      if (!roll.Equals("Admin", StringComparison.OrdinalIgnoreCase) &&
          !roll.Equals("Teacher", StringComparison.OrdinalIgnoreCase) &&
          !roll.Equals("Student", StringComparison.OrdinalIgnoreCase))
        throw new UnauthorizedAccessException("Role is not allowed to access documents.");
    }

    public async Task<DocumentResponseDto> UploadAsync(DocumentUploadDto dto,int userId,string roll)
    { 
      var student = await _context.Students.FirstOrDefaultAsync(s => s.Id == dto.StudentId);
      
      if(student == null)
      {
        throw new KeyNotFoundException ("Student Not Found.");
      }
      if(dto.File == null || dto.File.Length == 0)
      {
        throw new ArgumentException ("File is required.");
      }
      var allowedExtenstion = new[]
      {
        ".pdf",
            ".jpg",
            ".jpeg",
            ".png",
            ".doc",
            ".docx",
      };
      var extension = Path.GetExtension(dto.File.FileName).ToLowerInvariant();
      if (!allowedExtenstion.Contains(extension))
      {
        throw new ArgumentException ("Unsupported file type.");
      }

      var maxFileSize = 5 * 1024 * 1024;
      if (dto.File.Length > maxFileSize)
      {
        throw new ArgumentException ("File Size is More than 5 MB.");
      }

      if (!HasValidSignature(dto.File, extension))
      {
        throw new ArgumentException("File content does not match the allowed file type.");
      }
       
      await EnsureStudentAccessAsync(student, userId, roll);

      var uploadFolder = Path.Combine(_environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),"uploads","documents");
      if (!Directory.Exists(uploadFolder))
      {
         Directory.CreateDirectory(uploadFolder);      
      }
      var storedFileName = $"{Guid.NewGuid()}{extension}";
      var fullPath = Path.Combine(uploadFolder,storedFileName);

      using (var stream =new FileStream(
           fullPath,
           FileMode.Create
      ))
      {
        await dto.File.CopyToAsync(stream);
      }

      var document = new Document
      {
        StudentId = dto.StudentId,
        FileName = dto.File.FileName,
        UserId = userId,
        StoredFileName = storedFileName,
        FilePath = $"/uploads/documents/{storedFileName}",
        ContentType = dto.File.ContentType,
        FileSize = dto.File.Length,
        UploadedAt = DateTime.UtcNow
      };
      _context.Add(document);
      await _context.SaveChangesAsync();
      return new DocumentResponseDto
      {
            Id = document.Id,

            StudentId = document.StudentId,
            UploadUserId = userId,

            FileName = document.FileName,

            ContentType = document.ContentType,

            FileSize = document.FileSize,

            UploadedAt = document.UploadedAt,

            ViewUrl = $"/api/Document/{document.Id}/view",

            DownloadUrl =
                $"/api/Document/{document.Id}/download"
      };
    }
    public async Task<(byte[] FileBytes, string ContentType,string FileName)? > GetFileAsync(int documentId, int userId, string roll)
    {
      var document = await _context.Documents
                     .Include(d => d.student)
                     .FirstOrDefaultAsync( d => d.Id == documentId);
      if (document == null)
      {
        return null;
      }

      if (document.student == null)
        throw new InvalidOperationException("Document has no associated student record.");

      await EnsureStudentAccessAsync(document.student, userId, roll);
      var fullPath = Path.Combine(
        _environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),
        "uploads",
        "documents",
        document.StoredFileName
      );
      if (!File.Exists(fullPath))
      {
        return null;
      }
      var butes = await File.ReadAllBytesAsync(fullPath);

      return (
        butes,
        document.ContentType,
        document.FileName
      );
    }
    public async Task<List<DocumentResponseDto>>GetByStudentIdAsync(int studentId,int userId,   string roll)
    {
      var student = await _context.Students
        .AsNoTracking()
        .FirstOrDefaultAsync(s => s.Id == studentId);

      if (student == null)
      {
        return [];
      }

      await EnsureStudentAccessAsync(student, userId, roll);

      var documents = await _context.Documents
        .AsNoTracking()
        .Where(d => d.StudentId == studentId)
        .OrderByDescending(d => d.UploadedAt)
        .ToListAsync();

      return documents.Select(ToResponse).ToList();
    }

    public async Task<List<DocumentResponseDto>>GetAllAsync(string? email,string? fileName,int userId,string roll)
    {
      var documents = _context.Documents
        .AsNoTracking()
        .Include(d => d.student)
        .ThenInclude(s => s!.User)
        .AsQueryable();

      if (roll.Equals("Student", StringComparison.OrdinalIgnoreCase))
      {
        documents = documents.Where(d =>
          d.student != null && d.student.UserId == userId);
      }
      else if (roll.Equals("Teacher", StringComparison.OrdinalIgnoreCase))
      {
        var studentIds = await _context.StudentEnrollments
          .Where(e => e.IsCurrent &&
            _context.TeacherAssignments.Any(a =>
              a.Teacher.UserId == userId &&
              a.Teacher.IsActive &&
              a.Subject.IsActive &&
              a.Subject.ClassId == e.ClassId))
          .Select(e => e.StudentId)
          .Distinct()
          .ToListAsync();
        documents = documents.Where(d => studentIds.Contains(d.StudentId));
      }
      else if (!roll.Equals("Admin", StringComparison.OrdinalIgnoreCase))
      {
        throw new UnauthorizedAccessException("Role is not allowed to access documents.");
      }

      if (!string.IsNullOrWhiteSpace(email))
      {
        documents = documents.Where(d =>
          d.student != null &&
          ((d.student.Email != null && d.student.Email.Contains(email)) ||
           (d.student.User != null && d.student.User.Email.Contains(email))));
      }

      if (!string.IsNullOrWhiteSpace(fileName))
      {
        documents = documents.Where(d => d.FileName.Contains(fileName));
      }

      var results = await documents
        .OrderByDescending(d => d.UploadedAt)
        .ToListAsync();

      return results.Select(ToResponse).ToList();
    }
    private static DocumentResponseDto ToResponse(Document document)
    {
      return new DocumentResponseDto
      {
        Id = document.Id,
        StudentId = document.StudentId,
        UploadUserId = document.UserId,
        FileName = document.FileName,
        ContentType = document.ContentType,
        FileSize = document.FileSize,
        UploadedAt = document.UploadedAt,
        ViewUrl = $"/api/Document/{document.Id}/view",
        DownloadUrl = $"/api/Document/{document.Id}/download"
      };
    }

    public async Task DeleteAsync(int documentId,int userId,string roll)
    {
      var document = await _context.Documents
        .Include(d => d.student)
        .FirstOrDefaultAsync(d => d.Id == documentId);

      if (document == null)
      {  
        throw new KeyNotFoundException("Document not found.");
      }

      if (roll.Equals("Teacher", StringComparison.OrdinalIgnoreCase))
      {    
        throw new UnauthorizedAccessException(
        "Teachers cannot delete documents.");
      }

      if (roll.Equals("Student", StringComparison.OrdinalIgnoreCase))
      {
        if (document.student == null ||
            document.student.UserId != userId)
        {
            throw new UnauthorizedAccessException(
                "You can only delete your own documents.");
        }
      }
      else if (!roll.Equals("Admin", StringComparison.OrdinalIgnoreCase))
      {
        throw new UnauthorizedAccessException("Role is not allowed to delete documents.");
      }

      var webRootPath = _environment.WebRootPath;

      if (string.IsNullOrEmpty(webRootPath))
      {
        webRootPath = Path.Combine(
            _environment.ContentRootPath,
            "wwwroot");
      }

      var filePath = Path.Combine(
        webRootPath,
        "uploads",
        "documents",
        document.StoredFileName);

      if (File.Exists(filePath))
        File.Delete(filePath);

      _context.Documents.Remove(document);

      await _context.SaveChangesAsync();
    }

    private static bool HasValidSignature(IFormFile file, string extension)
    {
      Span<byte> header = stackalloc byte[8];
      using var stream = file.OpenReadStream();
      var read = stream.Read(header);
      if (read < 4) return false;

      return extension switch
      {
        ".pdf" => read >= 5 && header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46 && header[4] == 0x2D, // %PDF-
        ".png" => read >= 8 && header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A,
        ".jpg" or ".jpeg" => header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
        ".doc" => read >= 8 && header[0] == 0xD0 && header[1] == 0xCF && header[2] == 0x11 && header[3] == 0xE0 && header[4] == 0xA1 && header[5] == 0xB1 && header[6] == 0x1A && header[7] == 0xE1,
        ".docx" => header[0] == 0x50 && header[1] == 0x4B && header[2] == 0x03 && header[3] == 0x04, // ZIP
        _ => false
      };
    }
  }
}
