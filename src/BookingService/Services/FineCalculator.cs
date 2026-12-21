using BookingService.Models;
using BookingService.Options;

namespace BookingService.Services;

public static class FineCalculator
{
    public static decimal Compute(Booking booking, LoanPolicyOptions policy, DateTimeOffset now)
    {
        if (booking.FineWaivedAt is not null || booking.FinePaidAt is not null)
        {
            return 0m;
        }

        if (booking.FineAmount > 0 && booking.Status == BookingStatus.Returned)
        {
            return booking.FineAmount;
        }

        var end = booking.ReturnedAt ?? now;
        if (end <= booking.DueDate)
        {
            return 0m;
        }

        var days = Math.Max(1, (int)Math.Ceiling((end - booking.DueDate).TotalDays));
        var raw = days * policy.FinePerDay;
        return Math.Min(policy.MaxFine, decimal.Round(raw, 2, MidpointRounding.AwayFromZero));
    }

    public static bool IsUnpaid(Booking booking, LoanPolicyOptions policy, DateTimeOffset now)
        => Compute(booking, policy, now) > 0m;
}
