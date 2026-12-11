using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Auth
{
  public class LoginRequestDto
  {
    [Required]
    [EmailAddress]
    public string Email {get; set;} = string.Empty;

  }
}