using MessagingService.DTOs;
using MessagingService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace MessagingService.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
[EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
public class RelationsController(ILibraryRelationService relations) : ControllerBase
{
    [HttpGet("categories/{categoryId:guid}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(CategoryRelationDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CategoryRelationDto>> GetCategory(Guid categoryId, CancellationToken cancellationToken)
    {
        var category = await relations.GetCategoryAsync(categoryId, cancellationToken);
        return category is null ? NotFound() : Ok(category);
    }

    [HttpGet("categories/{categoryId:guid}/books")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(IReadOnlyList<BookRelationDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BookRelationDto>>> GetBooksByCategory(
        Guid categoryId,
        CancellationToken cancellationToken)
    {
        return Ok(await relations.GetBooksByCategoryAsync(categoryId, cancellationToken));
    }

    [HttpGet("authors/{authorId:guid}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AuthorRelationDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AuthorRelationDto>> GetAuthor(Guid authorId, CancellationToken cancellationToken)
    {
        var author = await relations.GetAuthorAsync(authorId, cancellationToken);
        return author is null ? NotFound() : Ok(author);
    }

    [HttpGet("authors/{authorId:guid}/books")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(IReadOnlyList<BookRelationDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BookRelationDto>>> GetBooksByAuthor(
        Guid authorId,
        CancellationToken cancellationToken)
    {
        return Ok(await relations.GetBooksByAuthorAsync(authorId, cancellationToken));
    }

    [HttpGet("books/{bookId:guid}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(BookRelationDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BookRelationDto>> GetBook(Guid bookId, CancellationToken cancellationToken)
    {
        var book = await relations.GetBookAsync(bookId, cancellationToken);
        return book is null ? NotFound() : Ok(book);
    }

    [HttpGet("summary")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [ProducesResponseType(typeof(RelationSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<RelationSummaryDto>> GetSummary(CancellationToken cancellationToken)
    {
        return Ok(await relations.GetSummaryAsync(cancellationToken));
    }
}
