using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DMZ.Community.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class CampaignReportedTotals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ReportedAt",
                table: "Campaigns",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReportedDonorCount",
                table: "Campaigns",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<long>(
                name: "ReportedRaisedCents",
                table: "Campaigns",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ReportedAt",
                table: "Campaigns");

            migrationBuilder.DropColumn(
                name: "ReportedDonorCount",
                table: "Campaigns");

            migrationBuilder.DropColumn(
                name: "ReportedRaisedCents",
                table: "Campaigns");
        }
    }
}
