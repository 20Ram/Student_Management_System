using System.Runtime.InteropServices;

using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.Services.Common;

public sealed class InstitutionClock : IInstitutionClock
{
    private readonly TimeZoneInfo _timeZone;

    public InstitutionClock(IConfiguration configuration)
    {
        var configured = configuration["Institution:TimeZoneId"] ?? "Asia/Kolkata";
        _timeZone = FindTimeZone(configured);
    }

    public string TimeZoneId => _timeZone.Id;
    public DateTimeOffset Now => TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, _timeZone);
    public DateOnly Today => DateOnly.FromDateTime(Now.DateTime);

    private static TimeZoneInfo FindTimeZone(string id)
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
        catch (TimeZoneNotFoundException) when (id.Equals("Asia/Kolkata", StringComparison.OrdinalIgnoreCase))
        {
            return TimeZoneInfo.FindSystemTimeZoneById(RuntimeInformation.IsOSPlatform(OSPlatform.Windows)
                ? "India Standard Time"
                : "Asia/Kolkata");
        }
    }
}
