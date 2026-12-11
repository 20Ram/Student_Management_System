using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

using CrudOperation.Application.DTOs.Common;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Students;
using CrudOperation.Domain.Entities;
namespace CrudOperation.Api.Controllers.Students
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Teacher")]
    public class StudentPaginationController : ControllerBase
    {
        private readonly IStudentService _studentService;

        public StudentPaginationController(
            IStudentService studentService)
        {
            _studentService = studentService;
        }

        [HttpGet("students")]
        public async Task<IActionResult> GetStudents(
            [FromQuery] PaginationQueryDto query)
        {
            int? teacherUserId = null;
            if (User.IsInRole("Teacher"))
            {
                if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id))
                    return Unauthorized(new { message = "User ID claim is missing." });
                teacherUserId = id;
            }

            var result = await _studentService.GetStudentsAsync(query, teacherUserId, HttpContext.RequestAborted);

            return Ok(result);
        }
    }
}
