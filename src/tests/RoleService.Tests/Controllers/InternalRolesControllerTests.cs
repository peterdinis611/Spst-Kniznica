using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using RoleService.Controllers;
using RoleService.DTOs;
using RoleService.Services;
using SpstKniznica.Common.Auth;

namespace RoleService.Tests.Controllers;

public class InternalRolesControllerTests
{
    private readonly IRoleAssignmentService _roles = Substitute.For<IRoleAssignmentService>();

    private InternalRolesController CreateSut() => new(_roles);

    [Fact]
    public async Task EmailsByClass_returns_bad_request_on_invalid_class()
    {
        _roles.GetEmailsByClassAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns<Task<IReadOnlyList<string>>>(_ => throw new ArgumentException("className required"));

        var act = async () => await CreateSut().EmailsByClass(" ", CancellationToken.None);

        await act.Should().ThrowAsync<ArgumentException>();
    }

    [Fact]
    public async Task EmailsByClass_returns_emails()
    {
        _roles.GetEmailsByClassAsync("3.A", Arg.Any<CancellationToken>())
            .Returns(["a@spst.sk", "b@spst.sk"]);

        var result = await CreateSut().EmailsByClass("3.A", CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().BeEquivalentTo(new[] { "a@spst.sk", "b@spst.sk" });
    }

    [Fact]
    public async Task GetAssignment_returns_404_when_missing()
    {
        _roles.GetAsync("missing", Arg.Any<CancellationToken>()).Returns((UserAssignmentDto?)null);

        var result = await CreateSut().GetAssignment("missing", CancellationToken.None);

        result.Result.Should().BeOfType<NotFoundResult>();
    }

    [Fact]
    public async Task Get_returns_role_list()
    {
        _roles.GetRolesAsync("user-1", Arg.Any<CancellationToken>())
            .Returns([AppRoles.Teacher]);

        var result = await CreateSut().Get("user-1", CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().BeEquivalentTo(new[] { AppRoles.Teacher });
    }
}
