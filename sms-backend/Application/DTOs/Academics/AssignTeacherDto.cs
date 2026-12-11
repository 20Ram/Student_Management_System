using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Academics;

public class AssignTeacherDto
{
    [Range(1, int.MaxValue)] 
    public int TeacherId { get; set; }
    [Range(1, int.MaxValue)] 
    public int SubjectId { get; set; }
}