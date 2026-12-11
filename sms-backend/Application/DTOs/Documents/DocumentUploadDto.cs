using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Documents
{
  public class DocumentUploadDto
  {
    public int StudentId {get; set;}
    public IFormFile? File {get; set;}
    
  }
}