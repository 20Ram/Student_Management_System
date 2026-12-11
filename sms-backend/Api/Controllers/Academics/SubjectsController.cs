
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
public class SubjectsController : ControllerBase
{
    private readonly ISubjectService _subjectService;
    private readonly IAcademicAccessService _access;

    public SubjectsController(ISubjectService subjectService, IAcademicAccessService access)
    {
        _subjectService = subjectService;
        _access = access;
    }

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? classId,
        [FromQuery] bool includeInactive = false)
    {
        var subjects = await _subjectService.GetAllAsync(
            classId, includeInactive);

        return Ok(subjects);
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> GetById(int id, CancellationToken ct = default)
    {
        if (User.IsInRole("Teacher"))
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) ||
                !await _access.TeacherHasSubjectAsync(userId, id, ct))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "You are not assigned to this subject." });
            }
        }

        var subject = await _subjectService.GetByIdAsync(id);

        if (subject is null)
            return NotFound(new { message = "Subject not found." });

        return Ok(subject);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Create(CreateSubjectDto dto)
    {
        try
        {
            var subject = await _subjectService.CreateAsync(dto);

            return CreatedAtAction(
                nameof(GetById),
                new { id = subject.Id },
                subject);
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
        int id, UpdateSubjectDto dto)
    {
        try
        {
            var subject = await _subjectService.UpdateAsync(id, dto);

            if (subject is null)
                return NotFound(new { message = "Subject not found." });

            return Ok(subject);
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
        var result = await _subjectService.DeactivateAsync(id);

        if (!result)
            return NotFound(new { message = "Subject not found." });

        return Ok(new { message = "Subject deactivated successfully." });
    }
}
