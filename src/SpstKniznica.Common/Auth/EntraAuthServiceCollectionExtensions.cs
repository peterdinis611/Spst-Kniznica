using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace SpstKniznica.Common.Auth;

public static class EntraAuthServiceCollectionExtensions
{
    public static IServiceCollection AddSpstEntraAuthentication(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment,
        bool requireAuthenticatedByDefault = false)
    {
        services.Configure<EntraOptions>(configuration.GetSection(EntraOptions.SectionName));
        var entra = configuration.GetSection(EntraOptions.SectionName).Get<EntraOptions>()
            ?? new EntraOptions();

        if (entra.GrantStaffInDevelopment && !environment.IsDevelopment())
        {
            throw new InvalidOperationException(
                "Entra:GrantStaffInDevelopment is only allowed when ASPNETCORE_ENVIRONMENT=Development.");
        }

        services.Configure<InternalApiOptions>(configuration.GetSection(InternalApiOptions.SectionName));
        ValidateInternalApiKey(
            configuration.GetSection(InternalApiOptions.SectionName).Get<InternalApiOptions>()
                ?? new InternalApiOptions(),
            environment);

        AddLocalRoleLookup(services, configuration);

        if (entra.Enabled)
        {
            if (string.IsNullOrWhiteSpace(entra.TenantId) ||
                string.IsNullOrWhiteSpace(entra.ClientId) ||
                string.IsNullOrWhiteSpace(entra.Audience))
            {
                throw new InvalidOperationException(
                    "Entra is enabled but TenantId/ClientId/Audience are missing.");
            }

            if (entra.GrantStaffInDevelopment)
            {
                Console.Error.WriteLine(
                    "[SECURITY] Entra:GrantStaffInDevelopment elevates every authenticated user to Admin+Librarian. " +
                    "Development only — never enable outside local loopback.");
            }

            services
                .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.Authority = entra.Authority;
                    options.Audience = entra.Audience;
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidIssuers =
                        [
                            $"https://login.microsoftonline.com/{entra.TenantId}/v2.0",
                            $"https://sts.windows.net/{entra.TenantId}/",
                        ],
                        ValidateAudience = true,
                        ValidAudiences =
                        [
                            entra.Audience,
                            entra.ClientId,
                            $"api://{entra.ClientId}",
                        ],
                        NameClaimType = "name",
                        RoleClaimType = ClaimTypes.Role,
                        RequireSignedTokens = true,
                        ValidateIssuerSigningKey = true,
                        ValidAlgorithms = [SecurityAlgorithms.RsaSha256],
                    };

                    options.Events = new JwtBearerEvents
                    {
                        OnTokenValidated = async context =>
                        {
                            MapRoles(context.Principal);
                            if (environment.IsDevelopment() && entra.GrantStaffInDevelopment)
                            {
                                EnsureDevelopmentStaffRoles(context.Principal);
                            }

                            var lookup = context.HttpContext.RequestServices.GetService<ILocalRoleLookup>();
                            if (lookup is not null)
                            {
                                var logger = context.HttpContext.RequestServices
                                    .GetService<ILoggerFactory>()
                                    ?.CreateLogger("Spst.LocalRoleClaims");
                                await LocalRoleClaimsEnricher.EnrichAsync(
                                    context.Principal,
                                    lookup,
                                    logger,
                                    context.HttpContext.RequestAborted);
                            }
                        },
                    };
                });
        }
        else
        {
            if (!environment.IsDevelopment())
            {
                throw new InvalidOperationException(
                    "Entra authentication is disabled. DevelopmentAuthHandler is only allowed " +
                    "when ASPNETCORE_ENVIRONMENT=Development. Enable Entra:Enabled for other environments.");
            }

            Console.Error.WriteLine(
                "[SECURITY] Entra:Enabled=false — DevelopmentAuthHandler is active. " +
                "SPST_DEV_ADMIN elevates to Admin only in Development.");

            services
                .AddAuthentication(DevelopmentAuthHandler.SchemeName)
                .AddScheme<Microsoft.AspNetCore.Authentication.AuthenticationSchemeOptions, DevelopmentAuthHandler>(
                    DevelopmentAuthHandler.SchemeName,
                    _ => { });
        }

        services.AddHttpContextAccessor();
        services.AddSingleton<IAuthorizationHandler, InternalApiKeyAuthorizationHandler>();

        services.AddAuthorization(options =>
        {
            options.AddPolicy(
                AuthPolicies.Authenticated,
                policy => policy.RequireAuthenticatedUser());

            options.AddPolicy(
                AuthPolicies.Staff,
                policy => policy.RequireRole(AppRoles.Librarian, AppRoles.Admin));

            options.AddPolicy(
                AuthPolicies.AdminOnly,
                policy => policy.RequireRole(AppRoles.Admin));

            options.AddPolicy(
                AuthPolicies.InternalService,
                policy => policy.AddRequirements(new InternalApiKeyRequirement()));

            options.FallbackPolicy = requireAuthenticatedByDefault
                ? new AuthorizationPolicyBuilder()
                    .RequireAuthenticatedUser()
                    .Build()
                : null;
        });

        return services;
    }

    private static void AddLocalRoleLookup(IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<RoleLookupOptions>(configuration.GetSection(RoleLookupOptions.SectionName));
        var roleLookup = configuration.GetSection(RoleLookupOptions.SectionName).Get<RoleLookupOptions>()
            ?? new RoleLookupOptions();

        if (!roleLookup.Enabled)
        {
            services.AddSingleton<ILocalRoleLookup>(NullLocalRoleLookup.Instance);
            return;
        }

        services.AddMemoryCache();
        services.AddHttpClient<ILocalRoleLookup, HttpLocalRoleLookup>((sp, client) =>
        {
            var opts = sp.GetRequiredService<IOptions<RoleLookupOptions>>().Value;
            var baseUrl = string.IsNullOrWhiteSpace(opts.BaseUrl)
                ? "http://127.0.0.1:5213"
                : opts.BaseUrl.TrimEnd('/');
            client.BaseAddress = new Uri(baseUrl + "/");
            client.Timeout = TimeSpan.FromSeconds(3);

            var internalApi = sp.GetRequiredService<IOptions<InternalApiOptions>>().Value;
            var key = InternalApiKeyResolver.ResolveOutbound(
                internalApi,
                InternalApiTargets.RoleService);
            if (!string.IsNullOrEmpty(key))
            {
                client.DefaultRequestHeaders.TryAddWithoutValidation(
                    InternalApiOptions.HeaderName,
                    key);
            }
        });
    }

    public static IApplicationBuilder UseSpstAuthentication(this IApplicationBuilder app)
        => app.UseAuthentication();

    private static void ValidateInternalApiKey(InternalApiOptions options, IHostEnvironment environment)
    {
        if (options.RequirePerServiceKeys)
        {
            if (!InternalApiKeyResolver.IsStrongSecret(options.IncomingKey))
            {
                throw new InvalidOperationException(
                    "InternalApi:IncomingKey must be a unique secret of at least 32 characters " +
                    "when InternalApi:RequirePerServiceKeys is true.");
            }

            return;
        }

        var key = options.SharedKey?.Trim() ?? string.Empty;
        var isDefault = string.Equals(
            key,
            InternalApiKeyResolver.InsecureDefaultKey,
            StringComparison.Ordinal);

        if (!environment.IsDevelopment())
        {
            if (string.IsNullOrEmpty(key) || isDefault)
            {
                throw new InvalidOperationException(
                    "InternalApi:SharedKey must be set to a strong non-default secret outside Development. " +
                    "Refuse to start with an empty or known-insecure key.");
            }

            if (key.Length < 32)
            {
                throw new InvalidOperationException(
                    "InternalApi:SharedKey must be at least 32 characters outside Development.");
            }

            return;
        }

        if (isDefault && !options.AllowInsecureDefaultKey)
        {
            throw new InvalidOperationException(
                "InternalApi:SharedKey is the well-known local placeholder. " +
                "Set InternalApi:AllowInsecureDefaultKey=true for explicit local-only use, " +
                "or replace SharedKey with a unique secret.");
        }

        if (isDefault)
        {
            Console.Error.WriteLine(
                "[SECURITY] InternalApi:SharedKey is the insecure Development placeholder. " +
                "Do not expose this stack beyond loopback.");
        }
    }

    private static void MapRoles(ClaimsPrincipal? principal)
    {
        if (principal?.Identity is not ClaimsIdentity identity)
        {
            return;
        }

        var roles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var claim in identity.FindAll("roles"))
        {
            roles.Add(claim.Value);
        }

        foreach (var claim in identity.FindAll("role"))
        {
            roles.Add(claim.Value);
        }

        foreach (var claim in identity.FindAll(ClaimTypes.Role))
        {
            roles.Add(claim.Value);
        }

        foreach (var role in roles)
        {
            if (!identity.HasClaim(ClaimTypes.Role, role))
            {
                identity.AddClaim(new Claim(ClaimTypes.Role, role));
            }
        }
    }

    /// <summary>
    /// Local Entra often authenticates before App roles exist in Azure.
    /// Give Admin+Librarian so the admin panel and staff writes work in Development.
    /// </summary>
    private static void EnsureDevelopmentStaffRoles(ClaimsPrincipal? principal)
    {
        if (principal?.Identity is not ClaimsIdentity identity)
        {
            return;
        }

        var hasStaff = identity.HasClaim(ClaimTypes.Role, AppRoles.Admin)
            || identity.HasClaim(ClaimTypes.Role, AppRoles.Librarian)
            || identity.FindAll("roles").Any(c =>
                c.Value.Equals(AppRoles.Admin, StringComparison.OrdinalIgnoreCase)
                || c.Value.Equals(AppRoles.Librarian, StringComparison.OrdinalIgnoreCase));

        if (hasStaff)
        {
            return;
        }

        identity.AddClaim(new Claim(ClaimTypes.Role, AppRoles.Admin));
        identity.AddClaim(new Claim(ClaimTypes.Role, AppRoles.Librarian));
    }
}
