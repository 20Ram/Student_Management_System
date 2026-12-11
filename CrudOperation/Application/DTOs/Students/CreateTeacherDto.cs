using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Students
{
  public class CreateTeacherDto()
  {
    [Required, StringLength(100)]
    public string Name {get; set;} = string.Empty;
    [Required, EmailAddress, StringLength(254)]
    public string Email {get; set;} = string.Empty;
     [Range(1, 120)]
     public int Age {get; set;}
     public string? Department {get; set;}
     public string Roll {get; set;} = string.Empty;
  }
}
