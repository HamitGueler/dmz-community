using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DMZ.Community.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class DraftsForPollsAndCampaigns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Draft",
                table: "Polls",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "Draft",
                table: "Campaigns",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Draft",
                table: "Polls");

            migrationBuilder.DropColumn(
                name: "Draft",
                table: "Campaigns");
        }
    }
}
