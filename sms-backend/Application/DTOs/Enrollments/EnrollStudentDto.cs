using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Enrollments;

public class EnrollStudentDto
{
    [Range(1, int.MaxValue)] 
    public int StudentId { get; set; }
    [Range(1, int.MaxValue)] 
    public int ClassId { get; set; }
}