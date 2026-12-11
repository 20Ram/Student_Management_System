using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.Services.Fees
{
    public class PaymentException : Exception
    {
        public int StatusCode { get; }

        public PaymentException(string message, int statusCode = 400) : base(message)
        {
            StatusCode = statusCode;
        }
    }
}
