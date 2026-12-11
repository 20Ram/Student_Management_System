using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

using CrudOperation.Application.DTOs.Academics;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Academics;
using CrudOperation.Domain.Entities;
namespace CrudOperation.Api.Controllers.Academics;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ClassesController : ControllerBase
{
    private readonly IClassService _classService;
    private readonly IAcademicAccessService _access;

    public ClassesController(IClassService classService, IAcademicAccessService access)
    {
        _classService = classService;
        _access = access;
    }
 
    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? courseId = null,
        [FromQuery] bool includeInactive = false)
    {
        if (courseId.HasValue && courseId.Value <= 0)
            return BadRequest(new { message = "Invalid course ID." });

        var classes = await _classService.GetAllAsync(
            courseId, includeInactive);

        return Ok(classes);
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> GetById(int id, CancellationToken ct = default)
    {
        if (id <= 0)
            return BadRequest(new { message = "Invalid class ID." });

        var isTeacher = User.IsInRole("Teacher");
        if (isTeacher)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) ||
                !await _access.TeacherHasClassAsync(userId, id, ct))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "You are not assigned to this class." });
            }
        }

        var result = await _classService.GetByIdAsync(id);

        if (result == null)
            return NotFound(new { message = "Class not found." });

        if (isTeacher)
        {
            return Ok(new
            {
                result.Id,
                result.Semester,
                result.Section,
                result.AcademicYear,
                result.IsActive,
                result.StudentCount,
                result.Capacity
            });
        }

        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Create(CreateClassDto dto)
    {
        try
        {
            var result = await _classService.CreateAsync(dto);

            return CreatedAtAction(
                nameof(GetById),
                new { id = result!.Id },
                result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Update(
        int id,
        UpdateClassDto dto)
    {
        if (id <= 0)
            return BadRequest(new { message = "Invalid class ID." });

        try
        {
            var result = await _classService.UpdateAsync(id, dto);

            if (result == null)
                return NotFound(new { message = "Class not found." });

            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    
    [HttpPatch("{id:int}/deactivate")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Deactivate(int id)
    {
        if (id <= 0)
            return BadRequest(new { message = "Invalid class ID." });

        var success = await _classService.DeactivateAsync(id);

        if (!success)
            return NotFound(new { message = "Class not found." });

        return Ok(new { message = "Class deactivated successfully." });
    }
}
