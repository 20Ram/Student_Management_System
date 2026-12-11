using CrudOperation.Domain.Entities;
namespace CrudOperation.Domain.Enums
{
    public static class PaymentStatus
    {
        public const string Pending = "Pending";
        public const string Paid = "Paid";
        public const string Failed = "Failed";
        public const string Cancelled = "Cancelled";
    }
}