using System.ComponentModel.DataAnnotations;
using CrudOperation.Domain.Entities;
namespace CrudOperation.Application.DTOs.Fees
{
  public class CreatePaymentOrderDto
  {
    [Range(1,int.MaxValue)]
    public int FeeItemId {get; set;}
  }
}