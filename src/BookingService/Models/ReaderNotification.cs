namespace BookingService.Models;

public sealed class ReaderNotification
{
    public Guid Id { get; set; }
    public required string ReaderEmail { get; set; }
    public required string Kind { get; set; }
    public required string Title { get; set; }
    public required string Body { get; set; }
    public Guid? BookingId { get; set; }
    public Guid? BookId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReadAt { get; set; }
}
