
using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Academics;

public class CreateClassDto
{
    [Range(1, int.MaxValue)]
    public int CourseId { get; set; }

    [Range(1, 20)]
    public int Semester { get; set; }

    [Required]
    [StringLength(10, MinimumLength = 1)]
    public string Section { get; set; } = "A";

    [Required]
    [RegularExpression(
        @"^\d{4}-\d{4}$",
        ErrorMessage = "Academic year must use the format YYYY-YYYY.")]
    public string AcademicYear { get; set; } = string.Empty;

    [Range(1, 100000)]
    public int? Capacity { get; set; }
}
