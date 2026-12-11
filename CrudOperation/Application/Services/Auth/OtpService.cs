using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;

using CrudOperation.Application.Interfaces;
using CrudOperation.Domain.Entities;
using CrudOperation.Infrastructure.Persistence;
namespace CrudOperation.Application.Services.Auth
{
  public class OtpService : IOtpService
  {
    private readonly AppDbContext _context;
    private const int MaxAttempts = 5;
    public OtpService(AppDbContext context)
    {
      _context = context;
    }
    public async Task<string> GenerateOtpAsync(string email)
    {
      var now = DateTime.UtcNow;
      var oldOtps = await _context.OtpVerifications
                .Where(o => o.Email == email && !o.IsUsed).ToListAsync();

      var activeLockout = oldOtps.Any(o => o.ExpiresAt > now && o.Attempts >= MaxAttempts);
      if (activeLockout)
      {
        throw new InvalidOperationException("Too many failed OTP attempts. Please wait until the current verification window expires.");
      }

      var carriedAttempts = oldOtps
        .Where(o => o.ExpiresAt > now)
        .Select(o => o.Attempts)
        .DefaultIfEmpty(0)
        .Max();

      foreach (var oldOtp in oldOtps){
          oldOtp.IsUsed = true;
      }

      var otpNumber = RandomNumberGenerator.GetInt32(100000, 1000000);
      var otp = otpNumber.ToString();
      var otpVerification = new OtpVerification
      {
        Email = email,
        OtpHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(otp))),
        ExpiresAt = now.AddMinutes(5),
        IsUsed = false,
        Attempts = carriedAttempts,
        CreatedAt = now
      };
      _context.OtpVerifications.Add(otpVerification);
      await _context.SaveChangesAsync();
      return otp;
    }

    public async Task InvalidateActiveOtpsAsync(string email)
    {
      var activeOtps = await _context.OtpVerifications
        .Where(o => o.Email == email && !o.IsUsed)
        .ToListAsync();
      if (activeOtps.Count == 0) return;

      foreach (var otp in activeOtps)
      {
        otp.IsUsed = true;
      }
      await _context.SaveChangesAsync();
    }
    public async Task<bool> VerifyOtpAsync(string email, string otp)
    {
      if (otp.Length != 6 || !otp.All(char.IsDigit))
        return false;

      var otpRecord = await _context.OtpVerifications
        .Where(o => o.Email == email && !o.IsUsed)
        .OrderByDescending(o => o.CreatedAt)
        .FirstOrDefaultAsync();
        
      if (otpRecord == null)
      {
        return false;
      }
      if (DateTime.UtcNow >= otpRecord.ExpiresAt)
      {
        _context.OtpVerifications.Remove(otpRecord);
        await _context.SaveChangesAsync();
        return false;
      }
      if (otpRecord.Attempts >= MaxAttempts)
      {
        return false;
      }
      otpRecord.Attempts++;
       
      var suppliedHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(otp)));
      if (!CryptographicOperations.FixedTimeEquals(
          Encoding.UTF8.GetBytes(otpRecord.OtpHash), Encoding.UTF8.GetBytes(suppliedHash)))
      {
        await _context.SaveChangesAsync();
        return false;
      }
      otpRecord.IsUsed = true;
      await _context.SaveChangesAsync();
      return true;
    }
  }
}
