using System.ComponentModel.DataAnnotations;

namespace CrudOperation.DTOs
{
  public class UpdateStudentDto
  {
    [StringLength(100, MinimumLength = 1)]
    public string? Name {get; set;}
    [EmailAddress, StringLength(254)]
    public string? Email {get; set;}
    [Range(1, 120)]
    public int? Age {get; set;}
    public string? Course {get; set;}
    [Range(0, 100)]
    public double? Marks {get; set;}
  }
}
