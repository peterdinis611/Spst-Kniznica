using System.Security.Claims;
using AuthService.Controllers;
using AuthService.DTOs;
using AuthService.Services;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using SpstKniznica.Common.Auth;

namespace AuthService.Tests.Controllers;

public class AuthControllerMeEdgeCaseTests
{
    private readonly IAuthSettingsProvider _settings = Substitute.For<IAuthSettingsProvider>();
    private readonly IAuditLogger _audit = Substitute.For<IAuditLogger>();

    private AuthController CreateSut(ClaimsPrincipal user)
        => new(_settings, _audit)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = user },
            },
        };

    [Fact]
    public void Me_with_unauthenticated_identity_is_not_staff()
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity()); // no auth type
        var result = CreateSut(user).Me();

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var dto = ok.Value.Should().BeOfType<AuthUserDto>().Subject;
        dto.IsAuthenticated.Should().BeFalse();
        dto.IsStaff.Should().BeFalse();
        dto.IsAdmin.Should().BeFalse();
    }

    [Fact]
    public void Me_with_librarian_role_is_staff_but_not_admin()
    {
        var identity = new ClaimsIdentity(
            [
                new Claim("oid", "lib-1"),
                new Claim("name", "Liba"),
                new Claim(ClaimTypes.Role, AppRoles.Librarian),
            ],
            authenticationType: "test");

        var result = CreateSut(new ClaimsPrincipal(identity)).Me();

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var dto = ok.Value.Should().BeOfType<AuthUserDto>().Subject;
        dto.IsAuthenticated.Should().BeTrue();
        dto.IsStaff.Should().BeTrue();
        dto.IsAdmin.Should().BeFalse();
        dto.Roles.Should().Contain(AppRoles.Librarian);
    }

    [Fact]
    public void Me_with_teacher_role_is_not_staff()
    {
        var identity = new ClaimsIdentity(
            [
                new Claim("oid", "teach-1"),
                new Claim(ClaimTypes.Role, AppRoles.Teacher),
            ],
            authenticationType: "test");

        var result = CreateSut(new ClaimsPrincipal(identity)).Me();

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var dto = ok.Value.Should().BeOfType<AuthUserDto>().Subject;
        dto.IsAuthenticated.Should().BeTrue();
        dto.IsStaff.Should().BeFalse();
        dto.Roles.Should().Contain(AppRoles.Teacher);
    }
}
