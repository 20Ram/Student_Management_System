using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Auth
{
  public class UpdateRoledto()
  {
     [Required]
      public string Roll { get; set; } = string.Empty;
  }
}