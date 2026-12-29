using CategoryService.DTOs;
using CategoryService.Models;
using SpstKniznica.Common.Pagination;

namespace CategoryService.Interfaces;

public interface ICategoryRepository
{
    Task<PagedResult<Category>> FindAsync(CategoryQueryFilter filter, CancellationToken cancellationToken = default);
    Task<CursorPage<Category>> FindByCursorAsync(CategoryCursorFilter filter, CancellationToken cancellationToken = default);
    Task<Category?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Category>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default);
    Task<Category?> GetTrackedByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task AddAsync(Category category, CancellationToken cancellationToken = default);
    void Update(Category category);
    void Remove(Category category);
    Task<bool> NameExistsAsync(string name, Guid? excludeId = null, CancellationToken cancellationToken = default);
}
