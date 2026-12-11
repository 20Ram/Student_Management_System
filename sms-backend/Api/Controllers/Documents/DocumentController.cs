using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using CrudOperation.Application.DTOs.Documents;
using CrudOperation.Application.Interfaces;
using CrudOperation.Application.Services.Documents;
using CrudOperation.Domain.Entities;
namespace CrudOperation.Api.Controllers.Documents
{
  [ApiController]
  [Route("api/[controller]")]
  public class DocumentController : ControllerBase
  {
    private readonly IDocumentService _documentService;
  
    public DocumentController (IDocumentService documentService)
    {
      _documentService = documentService;
    }
    [Authorize(Roles = "Admin,Teacher,Student")]
    [HttpPost("upload")]
    public async Task<IActionResult> Upload([FromForm] DocumentUploadDto dto)
    {
        var userInfo = GetCurrentUser();
        if (userInfo == null) 
        { 
          return Unauthorized(); 
        }
        var result = await _documentService.UploadAsync(
          dto,userInfo.Value.UserId, userInfo.Value.Role);
        
        return Ok(new
        {
        message = "Document uploaded successfully.",
        document = result
        });
    }
  
    [Authorize(Roles = "Admin,Teacher,Student")]
    [HttpGet("{id}/view")]
    public async Task<IActionResult> ViewDocument(int id)
    {
      var userInfo = GetCurrentUser(); 
      if (userInfo == null) 
      { 
        return Unauthorized(); 
      }

      var result =
        await _documentService.GetFileAsync(
          id,userInfo.Value.UserId, userInfo.Value.Role);

      if (result == null)
      { return NotFound();}

      return File(result.Value.FileBytes,result.Value.ContentType);
    }
    
    [Authorize(Roles = "Admin,Teacher,Student")] 
    [HttpGet("{id}/download")] 
    public async Task<IActionResult> Download(int id) 
    { 
        var userInfo = GetCurrentUser();

        if (userInfo == null) 
        { 
          return Unauthorized(); 
        } 

        var result = await _documentService.GetFileAsync( id, userInfo.Value.UserId, userInfo.Value.Role);

        if (result == null) 
        { 
          return NotFound(new { message = "Document not found." }); 
        } 
        return File( result.Value.FileBytes, result.Value.ContentType, result.Value.FileName ); 
            
    }
    private (int UserId, string Role)? GetCurrentUser() 
    { 
      var userIdClaim = User.FindFirst( ClaimTypes.NameIdentifier)?.Value;
     
      var roleClaim = User.FindFirst( ClaimTypes.Role)?.Value; 

      if (!int.TryParse( userIdClaim, out int userId)) 
      { 
        return null; 
      } 
      if (string.IsNullOrEmpty(roleClaim)) 
      { 
        return null; 
      } 
      return (userId, roleClaim); 
    } 

    [HttpGet]
    [Authorize(Roles = "Admin,Teacher,Student")]
    public async Task<IActionResult> GetAll([FromQuery] string? email,[FromQuery] string? fileName)
    {
      var userInfo = GetCurrentUser();
      if (userInfo == null)
      {
        return Unauthorized();
      }

      var documents = await _documentService.GetAllAsync(
        email,
        fileName,
        userInfo.Value.UserId,
        userInfo.Value.Role);

      return Ok(documents);
    }

    [Authorize(Roles = "Admin,Student")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var userInfo = GetCurrentUser();

        if (userInfo == null)
        {  return Unauthorized();}

        await _documentService.DeleteAsync(id,userInfo.Value.UserId,userInfo.Value.Role);

        return Ok(new
        {
            message = "Document deleted successfully."
        });
    }
  }  
}