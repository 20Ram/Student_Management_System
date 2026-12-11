using CrudOperation.Application.DTOs.Common;
using CrudOperation.Application.DTOs.Students;
namespace CrudOperation.Application.Interfaces
{
  public interface IStudentService
  {
    Task<object?> UpdateAsync(UpdateStudentDto dto,string email);
    Task<object?> GetProfileAsync(string email);
    Task<PaginatedResponseDto<object>>GetStudentsAsync(PaginationQueryDto query, int? teacherUserId = null, CancellationToken cancellationToken = default);
  }
}
