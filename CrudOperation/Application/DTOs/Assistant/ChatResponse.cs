using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Assistant
{
    public class ChatResponseDto
    {
        public string Reply { get; set; } = string.Empty; 
        public string ConversationId { get; set; } = string.Empty;
    }
}