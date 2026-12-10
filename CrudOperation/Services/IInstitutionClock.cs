namespace CrudOperation.Service;

public interface IInstitutionClock
{
    DateOnly Today { get; }
    DateTimeOffset Now { get; }
    string TimeZoneId { get; }
}
