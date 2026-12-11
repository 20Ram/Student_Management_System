using System.ComponentModel.DataAnnotations;

using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Assistant
{
    public class ChatRequestDto
    {
        [Required]
        [StringLength(2000, MinimumLength = 1)]
        public string Message { get; set; } = string.Empty;

        public string? ConversationId { get; set; }
    }
}