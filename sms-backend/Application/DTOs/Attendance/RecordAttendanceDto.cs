using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Attendance;

public class RecordAttendanceDto
{
    [Required]
    public DateOnly AttendanceDate { get; set; }

    [Required]
    [MinLength(1)]
    [MaxLength(500)]
    public List<AttendanceMarkDto> Records { get; set; } = [];
}

public class AttendanceMarkDto
{
    [Range(1, int.MaxValue)]
    public int StudentId { get; set; }
    public bool IsPresent { get; set; }
}
