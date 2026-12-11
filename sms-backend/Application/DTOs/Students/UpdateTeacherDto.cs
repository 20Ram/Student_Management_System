using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Students
{
  public class UpdateTeacherDto
  {
    [StringLength(100, MinimumLength = 1)]
    public string? Name {get; set;}
    [EmailAddress, StringLength(254)]
    public string? Email {get; set;}
    [Range(1, 120)]
    public int? Age {get; set;}
    public string? Roll {get; set;}
    public string? Department {get; set;}
  }
}
