using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Auth
{
  public class RegisterRequestDto
  {
    [Required]
    public string Name {get; set;} = string.Empty;
    [Required]
    [EmailAddress]
    public string Email {get; set;} = string.Empty;
    [Required]
    public string Roll {get; set;}  = string.Empty;

    [Range(1, 120)]
    public int? Age {get; set;}
    public int? CourseId { get; set; }
    public int? ClassId { get; set; }
    public string Department {get; set;} = string.Empty;

  }
}
