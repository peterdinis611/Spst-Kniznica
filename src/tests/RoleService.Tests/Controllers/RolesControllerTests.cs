using System.Security.Claims;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using RoleService.Controllers;
using RoleService.DTOs;
using RoleService.Services;
using SpstKniznica.Common.Auth;

namespace RoleService.Tests.Controllers;

public class RolesControllerTests
{
    private readonly IRoleAssignmentService _roles = Substitute.For<IRoleAssignmentService>();
    private readonly IAuditLogger _audit = Substitute.For<IAuditLogger>();

    private RolesController CreateSut(ClaimsPrincipal? user = null)
    {
        return new RolesController(_roles, _audit)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = user ?? new ClaimsPrincipal(new ClaimsIdentity(
                        [new Claim("oid", "admin-1"), new Claim(ClaimTypes.Role, AppRoles.Admin)],
                        authenticationType: "test")),
                },
            },
        };
    }

    [Fact]
    public void Catalog_returns_known_roles()
    {
        _roles.Catalog.Returns([AppRoles.Reader, AppRoles.Admin]);

        var result = CreateSut().Catalog();

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().BeEquivalentTo(new[] { AppRoles.Reader, AppRoles.Admin });
    }

    [Fact]
    public async Task Get_returns_404_when_missing()
    {
        _roles.GetAsync("missing", Arg.Any<CancellationToken>()).Returns((UserAssignmentDto?)null);

        var result = await CreateSut().Get("missing", CancellationToken.None);

        result.Result.Should().BeOfType<NotFoundResult>();
    }

    [Fact]
    public async Task Replace_returns_bad_request_on_validation_error()
    {
        _roles.ReplaceAsync("user-1", Arg.Any<ReplaceAssignmentsRequest>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns<Task<UserAssignmentDto>>(_ => throw new ArgumentException("Invalid role."));

        var act = async () => await CreateSut().Replace(
            "user-1",
            new ReplaceAssignmentsRequest { Roles = ["Nope"] },
            CancellationToken.None);

        await act.Should().ThrowAsync<ArgumentException>();
        _audit.DidNotReceiveWithAnyArgs().StaffAction(default!, default!, default!, default!, default);
    }

    [Fact]
    public async Task Replace_audits_successful_upsert()
    {
        var saved = new UserAssignmentDto
        {
            ObjectId = "user-1",
            Roles = [AppRoles.Librarian],
            Email = "lib@spst.sk",
        };
        _roles.ReplaceAsync("user-1", Arg.Any<ReplaceAssignmentsRequest>(), "admin-1", Arg.Any<CancellationToken>())
            .Returns(saved);

        var result = await CreateSut().Replace(
            "user-1",
            new ReplaceAssignmentsRequest { Roles = [AppRoles.Librarian] },
            CancellationToken.None);

        result.Result.Should().BeOfType<OkObjectResult>();
        _audit.Received(1).StaffAction(
            Arg.Any<ClaimsPrincipal>(),
            "role.assignment.upsert",
            "UserRoleAssignment",
            "user-1",
            Arg.Any<object?>());
    }
}
