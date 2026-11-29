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

public class AuthControllerLocalRolesTests
{
    [Fact]
    public void Me_reflects_locally_enriched_staff_roles()
    {
        // Simulates Gateway/Auth OnTokenValidated merge: Entra Reader + local Librarian.
        var identity = new ClaimsIdentity(
            [
                new Claim("oid", "user-local"),
                new Claim("name", "Local Librarian"),
                new Claim("preferred_username", "lib@spst.sk"),
                new Claim(ClaimTypes.Role, AppRoles.Reader),
                new Claim(ClaimTypes.Role, AppRoles.Librarian),
            ],
            authenticationType: "test");

        var sut = new AuthController(
            Substitute.For<IAuthSettingsProvider>(),
            Substitute.For<IAuditLogger>())
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(identity),
                },
            },
        };

        var result = sut.Me();
        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var dto = ok.Value.Should().BeOfType<AuthUserDto>().Subject;

        dto.IsStaff.Should().BeTrue();
        dto.IsAdmin.Should().BeFalse();
        dto.Roles.Should().BeEquivalentTo([AppRoles.Librarian, AppRoles.Reader]);
    }
}
