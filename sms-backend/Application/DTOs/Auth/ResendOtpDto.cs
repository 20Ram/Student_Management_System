using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Auth;

public sealed class ResendOtpDto
{
    [Required, EmailAddress]
    public string Email { get; set; } = string.Empty;
}
