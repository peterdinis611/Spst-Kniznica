using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AuthorService.Data.Migrations;

/// <inheritdoc />
public partial class AuthorIntegrationsFields : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Fresh databases need the columns in the migration itself. Existing catalogs
        // that already applied the previous no-op are patched by AuthorIntegrationsSchema.
        migrationBuilder.AddColumn<string>(
            name: "WikidataId",
            table: "Authors",
            type: "TEXT",
            maxLength: 32,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ViafId",
            table: "Authors",
            type: "TEXT",
            maxLength: 64,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ProfileUrl",
            table: "Authors",
            type: "TEXT",
            maxLength: 500,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "ProfileUrl",
            table: "Authors");

        migrationBuilder.DropColumn(
            name: "ViafId",
            table: "Authors");

        migrationBuilder.DropColumn(
            name: "WikidataId",
            table: "Authors");
    }
}
