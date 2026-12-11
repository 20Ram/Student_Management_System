using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Students
{
  public class CreateStudentDto
  {
    [Required, StringLength(100)]
    public string Name {get; set;} = string.Empty;
    [Required, EmailAddress, StringLength(254)]
    public string Email {get; set;} = string.Empty;
    [Range(1, 120)]
    public int Age {get; set;}
    public string Course {get; set;} = string.Empty; 
    [Range(0, 100)]
    public double Marks {get; set;}
    public string Roll {get; set;} = string.Empty;
  }
}
