using FluentAssertions;
using Microsoft.Extensions.Configuration;

namespace GatewayService.Tests.Configuration;

public class ReverseProxyConfigTests
{
    [Fact]
    public void Reverse_proxy_json_defines_core_clusters_and_routes()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        File.Exists(path).Should().BeTrue("reverse-proxy.json should be copied to test output");

        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        var clusters = config.GetSection("ReverseProxy:Clusters").GetChildren().Select(c => c.Key).ToArray();
        clusters.Should().Contain(["books", "auth", "bookings", "roles", "logs"]);

        var routes = config.GetSection("ReverseProxy:Routes").GetChildren().Select(c => c.Key).ToArray();
        routes.Should().NotBeEmpty();
        routes.Should().Contain(r =>
            string.Equals(
                config[$"ReverseProxy:Routes:{r}:ClusterId"],
                "books",
                StringComparison.OrdinalIgnoreCase));

        config["ReverseProxy:Routes:messaging-api:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:messaging-api-root:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:messaging-api-write:AuthorizationPolicy"].Should().Be("AdminOnly");
    }

    [Fact]
    public void Book_lookup_routes_require_staff()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        config["ReverseProxy:Routes:books-isbn-lookup:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:books-isbn-lookup:Match:Path"].Should().Be("/api/books/lookup/{**catch-all}");
        config["ReverseProxy:Routes:books-isbn-lookup:ClusterId"].Should().Be("books");
        config["ReverseProxy:Routes:books-copies-lookup:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:books-copies-lookup:Match:Path"].Should().Be("/api/books/copies/lookup");
    }

    [Fact]
    public void Support_ticket_admin_routes_require_staff()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        config["ReverseProxy:Routes:admin-staff-tickets:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:admin-staff-tickets:Match:Path"].Should().Be("/api/admin/tickets");
        config["ReverseProxy:Routes:admin-staff-tickets-item:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:admin-staff-tickets-item:Match:Path"].Should().Be("/api/admin/tickets/{**catch-all}");
    }

    [Fact]
    public void Frontend_analytics_admin_route_requires_staff()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        config["ReverseProxy:Routes:admin-staff-analytics:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:admin-staff-analytics:Match:Path"].Should().Be("/api/admin/analytics");
        config["ReverseProxy:Routes:admin-staff-analytics:ClusterId"].Should().Be("analytics");
        config["ReverseProxy:Routes:analytics-api:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:analytics-api:Match:Path"].Should().Be("/api/analytics/{**catch-all}");
        config["ReverseProxy:Routes:analytics-api-root:AuthorizationPolicy"].Should().Be("Staff");
        config["ReverseProxy:Routes:analytics-api-root:Match:Path"].Should().Be("/api/analytics");
    }

    [Fact]
    public void Site_appearance_route_is_public_get()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        config["ReverseProxy:Routes:site-appearance:ClusterId"].Should().Be("admin");
        config["ReverseProxy:Routes:site-appearance:Match:Path"].Should().Be("/api/site/appearance");
        config["ReverseProxy:Routes:site-appearance:AuthorizationPolicy"].Should().BeNull();
    }

    [Fact]
    public void Loan_policy_get_route_is_public()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        config["ReverseProxy:Routes:bookings-policy:ClusterId"].Should().Be("bookings");
        config["ReverseProxy:Routes:bookings-policy:Match:Path"].Should().Be("/api/bookings/policy");
        config["ReverseProxy:Routes:bookings-policy:Match:Methods:0"].Should().Be("GET");
        config["ReverseProxy:Routes:bookings-policy:AuthorizationPolicy"].Should().BeNull();
        config["ReverseProxy:Routes:bookings-api:AuthorizationPolicy"].Should().Be("Authenticated");
    }

    [Fact]
    public void Public_catalog_reads_are_not_staff_gated()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var config = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .Build();

        config["ReverseProxy:Routes:books-api:AuthorizationPolicy"].Should().BeNull();
        config["ReverseProxy:Routes:books-api-root:AuthorizationPolicy"].Should().BeNull();
        config["ReverseProxy:Routes:authors-api:AuthorizationPolicy"].Should().BeNull();
        config["ReverseProxy:Routes:categories-api:AuthorizationPolicy"].Should().BeNull();
        config["ReverseProxy:Routes:auth-api:AuthorizationPolicy"].Should().BeNull();
    }

    [Fact]
    public void Gateway_does_not_publish_internal_service_paths()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "reverse-proxy.json");
        var json = File.ReadAllText(path);

        json.Should().NotContain("/api/internal");
    }
}
