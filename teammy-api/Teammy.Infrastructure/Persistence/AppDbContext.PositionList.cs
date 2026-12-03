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

        modelBuilder.Entity<StaffProfile>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("staff_profiles_pkey");

            entity.ToTable("staff_profiles", "teammy");

            entity.Property(e => e.AcademicTitle).HasMaxLength(50);
            entity.Property(e => e.Department).HasMaxLength(200);
            entity.Property(e => e.ResearchAreas).HasMaxLength(2000);
            entity.Property(e => e.Bio).HasMaxLength(2000);
            entity.Property(e => e.OfficeHours).HasMaxLength(300);
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(d => d.User).WithOne(p => p.StaffProfile)
                .HasForeignKey<StaffProfile>(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("staff_profiles_user_id_fkey");
        });

        ApplySqlServerRules(modelBuilder);
    }
}
