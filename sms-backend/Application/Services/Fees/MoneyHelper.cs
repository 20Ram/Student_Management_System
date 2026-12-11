using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.Services.Fees
{
    public static class MoneyHelper
    {
        public static long ToPaise(decimal rupees)
        {
            if (rupees <= 0 || rupees > long.MaxValue / 100m)
                throw new PaymentException("Invalid payment amount.");
            decimal paise = decimal.Round(rupees * 100m, 0, MidpointRounding.AwayFromZero);
            if (paise <= 0 || paise > long.MaxValue)
                throw new PaymentException("Invalid payment amount.");
            return (long)paise;
        }
    }
}
