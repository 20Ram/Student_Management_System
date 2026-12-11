using CrudOperation.Application.DTOs.Assistant;
namespace CrudOperation.Application.Interfaces
{
    public interface IChatService
    {
        Task<ChatResponseDto> GetReplyAsync(string message,string userId,string role, string? requestedConversationId = null);
        
    }
}