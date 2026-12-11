using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Documents
{
  public class DocumentResponseDto
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public int UploadUserId { get; set; }

    public string? FileName { get; set; } 

    public string? ContentType { get; set; }

    public long FileSize { get; set; }

    public DateTime UploadedAt { get; set; }

    public string? ViewUrl { get; set; }

    public string? DownloadUrl { get; set; }
}
}