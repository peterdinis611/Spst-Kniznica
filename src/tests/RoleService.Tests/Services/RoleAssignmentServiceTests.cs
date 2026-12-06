using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using RoleService.Data;
using RoleService.DTOs;
using RoleService.Services;
using SpstKniznica.Common.Auth;

namespace RoleService.Tests.Services;

public sealed class RoleAssignmentServiceTests : IAsyncLifetime
{
    private readonly SqliteConnection _connection;
    private readonly RoleDbContext _db;
    private readonly RoleAssignmentService _sut;

    public RoleAssignmentServiceTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
        var options = new DbContextOptionsBuilder<RoleDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new RoleDbContext(options);
        _db.Database.EnsureCreated();
        _sut = new RoleAssignmentService(_db);
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
        await _connection.DisposeAsync();
    }

    public Task InitializeAsync() => Task.CompletedTask;

    [Fact]
    public void Catalog_contains_fixed_app_roles()
    {
        _sut.Catalog.Should().BeEquivalentTo(
            [AppRoles.Reader, AppRoles.Librarian, AppRoles.Admin, AppRoles.Teacher]);
    }

    [Fact]
    public async Task Replace_stores_class_name_for_teacher_and_keeps_it_when_omitted()
    {
        var first = await _sut.ReplaceAsync(
            "oid-teacher",
            new ReplaceAssignmentsRequest { Roles = [AppRoles.Teacher], ClassName = " 3.A " },
            "oid-admin");
        first.ClassName.Should().Be("3.A");

        var second = await _sut.ReplaceAsync(
            "oid-teacher",
            new ReplaceAssignmentsRequest { Roles = [AppRoles.Teacher, AppRoles.Reader] },
            "oid-admin");
        second.ClassName.Should().Be("3.A");

        var cleared = await _sut.ReplaceAsync(
            "oid-teacher",
            new ReplaceAssignmentsRequest { Roles = [AppRoles.Teacher], ClassName = "" },
            "oid-admin");
        cleared.ClassName.Should().BeNull();
    }

    [Fact]
    public async Task GetEmailsByClass_returns_distinct_normalized_emails()
    {
        await _sut.ReplaceAsync(
            "oid-a",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Reader],
                Email = "Ana@spst.sk",
                ClassName = "3.A",
            },
            "oid-admin");
        await _sut.ReplaceAsync(
            "oid-b",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Reader],
                Email = "bob@spst.sk",
                ClassName = "3.a",
            },
            "oid-admin");
        await _sut.ReplaceAsync(
            "oid-c",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Reader],
                Email = "other@spst.sk",
                ClassName = "4.B",
            },
            "oid-admin");

        var emails = await _sut.GetEmailsByClassAsync("3.A");
        emails.Should().BeEquivalentTo(["ana@spst.sk", "bob@spst.sk"]);
    }

    [Fact]
    public async Task Replace_upserts_roles_and_replaces_set()
    {
        var first = await _sut.ReplaceAsync(
            "oid-1",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Reader, AppRoles.Librarian],
                DisplayName = "Jana",
                Email = "jana@spst.sk",
            },
            "admin-1");

        first.Roles.Should().BeEquivalentTo([AppRoles.Librarian, AppRoles.Reader]);
        first.DisplayName.Should().Be("Jana");

        var second = await _sut.ReplaceAsync(
            "oid-1",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Admin],
            },
            "admin-1");

        second.Roles.Should().Equal(AppRoles.Admin);
        second.DisplayName.Should().Be("Jana");
        second.Email.Should().Be("jana@spst.sk");

        var roles = await _sut.GetRolesAsync("oid-1");
        roles.Should().Equal(AppRoles.Admin);
    }

    [Fact]
    public async Task Replace_rejects_unknown_role()
    {
        var act = () => _sut.ReplaceAsync(
            "oid-1",
            new ReplaceAssignmentsRequest { Roles = ["SuperUser"] },
            "admin-1");

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*Unknown role*");
    }

    [Fact]
    public async Task DeleteRole_removes_single_assignment()
    {
        await _sut.ReplaceAsync(
            "oid-2",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Librarian, AppRoles.Admin],
            },
            "admin-1");

        var deleted = await _sut.DeleteRoleAsync("oid-2", AppRoles.Librarian);
        deleted.Should().BeTrue();

        var remaining = await _sut.GetRolesAsync("oid-2");
        remaining.Should().Equal(AppRoles.Admin);
    }

    [Fact]
    public async Task List_filters_by_query_and_role()
    {
        await _sut.ReplaceAsync(
            "aaa",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Librarian],
                Email = "anna@school.sk",
            },
            "admin-1");
        await _sut.ReplaceAsync(
            "bbb",
            new ReplaceAssignmentsRequest
            {
                Roles = [AppRoles.Admin],
                Email = "bob@school.sk",
            },
            "admin-1");

        var byEmail = await _sut.ListAsync("anna", null);
        byEmail.Should().ContainSingle().Which.ObjectId.Should().Be("aaa");

        var byRole = await _sut.ListAsync(null, AppRoles.Admin);
        byRole.Should().ContainSingle().Which.ObjectId.Should().Be("bbb");
    }

    [Fact]
    public async Task GetRoles_returns_empty_for_unknown_user()
    {
        var roles = await _sut.GetRolesAsync("missing");
        roles.Should().BeEmpty();
    }
}
