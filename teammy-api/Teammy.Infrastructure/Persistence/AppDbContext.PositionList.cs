using Microsoft.EntityFrameworkCore;
using Teammy.Infrastructure.Persistence.Models;

namespace Teammy.Infrastructure.Persistence;

public partial class AppDbContext
{
    partial void OnModelCreatingPartial(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<PositionList>(entity =>
        {
            entity.HasKey(e => e.PositionId).HasName("position_list_pkey");

            entity.ToTable("position_list", "teammy");

            entity.Property(e => e.PositionId).HasDefaultValueSql("NEWID()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(e => new { e.MajorId, e.PositionName }, "position_list_major_id_position_name_key").IsUnique();

            entity.HasOne(d => d.Major).WithMany()
                .HasForeignKey(d => d.MajorId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("position_list_major_id_fkey");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasOne(d => d.DesiredPosition).WithMany(p => p.Users)
                .HasForeignKey(d => d.DesiredPositionId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("users_desired_position_id_fkey");
        });

        ApplySqlServerRules(modelBuilder);
    }
}
