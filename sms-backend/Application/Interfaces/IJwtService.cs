using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.Interfaces
{
  public interface IJwtService
  {
    string GenerateToken(User user);
  }
}