namespace CrudOperation.Application.Interfaces
{
    public interface IChatDataService
    {
        Task<string> GetStudentContextAsync(string userId);

        Task<string> GetCourseContextAsync(
            string userId, string role);

        Task<string> GetStudentStatisticsAsync(string userId, string role);

        Task<string> GetDocumentContextAsync(
            string userId, string role);
        
        Task<string> GetFeeContextAsync(string studentId);

        Task<string> GetAttendanceContextAsync(string userId, string role);

        Task<string> GetClassContextAsync(string userId, string role);
    }
}