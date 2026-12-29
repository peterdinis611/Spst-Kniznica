using BookingService.DTOs;
using SpstKniznica.Common.Pagination;

namespace BookingService.Interfaces;

public interface IBookingService
{
    Task<PagedResult<BookingDto>> SearchAsync(BookingQueryFilter filter, CancellationToken cancellationToken = default);
    Task<BookingDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<BookingDto>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default);
    Task<BookingDto> CreateAsync(CreateBookingRequest request, CancellationToken cancellationToken = default);
    Task<BookingDto> UpdateAsync(Guid id, UpdateBookingRequest request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<BookingDto> CancelAsync(Guid id, CancellationToken cancellationToken = default);
    Task<BookingDto> RenewAsync(Guid id, int? extraDays = null, CancellationToken cancellationToken = default);
    Task<BookingDto> CheckoutAsync(Guid id, Guid? bookCopyId = null, CancellationToken cancellationToken = default);
    Task<BookingDto> ReturnAsync(Guid id, CancellationToken cancellationToken = default);
}
