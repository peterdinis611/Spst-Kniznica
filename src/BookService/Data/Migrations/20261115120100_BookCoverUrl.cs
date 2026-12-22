using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BookService.Data.Migrations;

/// <inheritdoc />
public partial class BookCoverUrl : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Fresh databases need the column in the migration itself. Existing catalogs
        // that already applied the previous no-op are patched by BookIntegrationsSchema.
        migrationBuilder.AddColumn<string>(
            name: "CoverUrl",
            table: "Books",
            type: "TEXT",
            maxLength: 500,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "CoverUrl",
            table: "Books");
    }
}
