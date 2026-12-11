using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.Interfaces
{
  public interface IEmailService
  {
    Task SendEmailAsync(string toEmail, string subject, string body);
  }
}