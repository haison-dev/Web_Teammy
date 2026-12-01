using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "teammy");

            migrationBuilder.CreateTable(
                name: "majors",
                schema: "teammy",
                columns: table => new
                {
                    major_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    major_name = table.Column<string>(type: "nvarchar(450)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("majors_pkey", x => x.major_id);
                });

            migrationBuilder.CreateTable(
                name: "roles",
                schema: "teammy",
                columns: table => new
                {
                    role_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    name = table.Column<string>(type: "nvarchar(450)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("roles_pkey", x => x.role_id);
                    table.CheckConstraint("ck_roles_name", "[name] IN ('admin','moderator','mentor','student')");
                });

            migrationBuilder.CreateTable(
                name: "semesters",
                schema: "teammy",
                columns: table => new
                {
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    season = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    year = table.Column<int>(type: "int", nullable: true),
                    start_date = table.Column<DateOnly>(type: "date", nullable: true),
                    end_date = table.Column<DateOnly>(type: "date", nullable: true),
                    is_active = table.Column<bool>(type: "bit", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("semesters_pkey", x => x.semester_id);
                });

            migrationBuilder.CreateTable(
                name: "skill_dictionary",
                schema: "teammy",
                columns: table => new
                {
                    token = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    role = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    major = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("skill_dictionary_pkey", x => x.token);
                });

            migrationBuilder.CreateTable(
                name: "position_list",
                schema: "teammy",
                columns: table => new
                {
                    position_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    major_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    position_name = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("position_list_pkey", x => x.position_id);
                    table.ForeignKey(
                        name: "position_list_major_id_fkey",
                        column: x => x.major_id,
                        principalSchema: "teammy",
                        principalTable: "majors",
                        principalColumn: "major_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "semester_policy",
                schema: "teammy",
                columns: table => new
                {
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    team_self_select_start = table.Column<DateOnly>(type: "date", nullable: false),
                    team_self_select_end = table.Column<DateOnly>(type: "date", nullable: false),
                    team_suggest_start = table.Column<DateOnly>(type: "date", nullable: false),
                    topic_self_select_start = table.Column<DateOnly>(type: "date", nullable: false),
                    topic_self_select_end = table.Column<DateOnly>(type: "date", nullable: false),
                    topic_suggest_start = table.Column<DateOnly>(type: "date", nullable: false),
                    desired_group_size_min = table.Column<int>(type: "int", nullable: false, defaultValue: 4),
                    desired_group_size_max = table.Column<int>(type: "int", nullable: false, defaultValue: 6)
                },
                constraints: table =>
                {
                    table.PrimaryKey("semester_policy_pkey", x => x.semester_id);
                    table.CheckConstraint("ck_semester_policy_size", "[desired_group_size_min] > 0 AND [desired_group_size_max] >= 2");
                    table.ForeignKey(
                        name: "semester_policy_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "skill_aliases",
                schema: "teammy",
                columns: table => new
                {
                    alias = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    token = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("skill_aliases_pkey", x => x.alias);
                    table.ForeignKey(
                        name: "skill_aliases_token_fkey",
                        column: x => x.token,
                        principalSchema: "teammy",
                        principalTable: "skill_dictionary",
                        principalColumn: "token");
                });

            migrationBuilder.CreateTable(
                name: "users",
                schema: "teammy",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    email = table.Column<string>(type: "nvarchar(320)", maxLength: 320, nullable: false),
                    password_hash = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: true),
                    email_verified = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    display_name = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    avatar_url = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    phone = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    student_code = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: true),
                    gender = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    major_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    gpa = table.Column<double>(type: "float", nullable: true),
                    desired_position_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    portfolio_url = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    skills = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    skills_completed = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    is_active = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("users_pkey", x => x.user_id);
                    table.ForeignKey(
                        name: "users_desired_position_id_fkey",
                        column: x => x.desired_position_id,
                        principalSchema: "teammy",
                        principalTable: "position_list",
                        principalColumn: "position_id");
                    table.ForeignKey(
                        name: "users_major_id_fkey",
                        column: x => x.major_id,
                        principalSchema: "teammy",
                        principalTable: "majors",
                        principalColumn: "major_id");
                });

            migrationBuilder.CreateTable(
                name: "announcements",
                schema: "teammy",
                columns: table => new
                {
                    announcement_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    scope = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "semester"),
                    target_role = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    target_group_ids = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    target_user_ids = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    content = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    pinned = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    publish_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    expire_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("announcements_pkey", x => x.announcement_id);
                    table.CheckConstraint("ck_announcements_scope", "[scope] IN ('global','semester','role','group','groups_without_topic','groups_understaffed','students_without_group')");
                    table.ForeignKey(
                        name: "announcements_created_by_fkey",
                        column: x => x.created_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "announcements_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                });

            migrationBuilder.CreateTable(
                name: "student_semesters",
                schema: "teammy",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    is_current = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("student_semesters_pkey", x => new { x.user_id, x.semester_id });
                    table.ForeignKey(
                        name: "student_semesters_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "student_semesters_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "topics",
                schema: "teammy",
                columns: table => new
                {
                    topic_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    major_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    title = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    skills = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "open"),
                    created_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("topics_pkey", x => x.topic_id);
                    table.CheckConstraint("ck_topics_status", "[status] IN ('open','closed','archived')");
                    table.ForeignKey(
                        name: "topics_created_by_fkey",
                        column: x => x.created_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "topics_major_id_fkey",
                        column: x => x.major_id,
                        principalSchema: "teammy",
                        principalTable: "majors",
                        principalColumn: "major_id");
                    table.ForeignKey(
                        name: "topics_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                });

            migrationBuilder.CreateTable(
                name: "user_reports",
                schema: "teammy",
                columns: table => new
                {
                    report_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    reporter_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    target_type = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    target_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    reason = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "open"),
                    assigned_to = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("user_reports_pkey", x => x.report_id);
                    table.CheckConstraint("ck_user_reports_status", "[status] IN ('open','in_progress','resolved','dismissed')");
                    table.CheckConstraint("ck_user_reports_target_type", "[target_type] IN ('post','message','task_comment','user','file')");
                    table.ForeignKey(
                        name: "user_reports_assigned_to_fkey",
                        column: x => x.assigned_to,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "user_reports_reporter_id_fkey",
                        column: x => x.reporter_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "user_reports_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                });

            migrationBuilder.CreateTable(
                name: "user_roles",
                schema: "teammy",
                columns: table => new
                {
                    user_role_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    role_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("user_roles_pkey", x => x.user_role_id);
                    table.ForeignKey(
                        name: "user_roles_role_id_fkey",
                        column: x => x.role_id,
                        principalSchema: "teammy",
                        principalTable: "roles",
                        principalColumn: "role_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "user_roles_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "groups",
                schema: "teammy",
                columns: table => new
                {
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    topic_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    mentor_ids = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    major_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    name = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    max_members = table.Column<int>(type: "int", nullable: false),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "recruiting"),
                    skills = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("groups_pkey", x => x.group_id);
                    table.CheckConstraint("ck_groups_max_members", "[max_members] > 0");
                    table.CheckConstraint("ck_groups_status", "[status] IN ('recruiting','active','pending_close','closed')");
                    table.ForeignKey(
                        name: "groups_major_id_fkey",
                        column: x => x.major_id,
                        principalSchema: "teammy",
                        principalTable: "majors",
                        principalColumn: "major_id");
                    table.ForeignKey(
                        name: "groups_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "groups_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                    table.ForeignKey(
                        name: "groups_topic_id_fkey",
                        column: x => x.topic_id,
                        principalSchema: "teammy",
                        principalTable: "topics",
                        principalColumn: "topic_id");
                });

            migrationBuilder.CreateTable(
                name: "topics_mentor",
                schema: "teammy",
                columns: table => new
                {
                    topic_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("topics_mentor_pkey", x => new { x.topic_id, x.mentor_id });
                    table.ForeignKey(
                        name: "topics_mentor_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "topics_mentor_topic_id_fkey",
                        column: x => x.topic_id,
                        principalSchema: "teammy",
                        principalTable: "topics",
                        principalColumn: "topic_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "activity_logs",
                schema: "teammy",
                columns: table => new
                {
                    activity_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    entity_type = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    entity_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    action = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    actor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    target_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    message = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    metadata = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "success"),
                    platform = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    severity = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "info"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("activity_logs_pkey", x => x.activity_id);
                    table.ForeignKey(
                        name: "activity_logs_actor_id_fkey",
                        column: x => x.actor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "activity_logs_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "activity_logs_target_user_id_fkey",
                        column: x => x.target_user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "backlog_items",
                schema: "teammy",
                columns: table => new
                {
                    backlog_item_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    priority = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "planned"),
                    category = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    story_points = table.Column<int>(type: "int", nullable: true),
                    owner_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    created_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    due_date = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("backlog_items_pkey", x => x.backlog_item_id);
                    table.CheckConstraint("ck_backlog_items_status", "[status] IN ('planned','ready','in_progress','blocked','completed','archived')");
                    table.ForeignKey(
                        name: "backlog_items_created_by_fkey",
                        column: x => x.created_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "backlog_items_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "backlog_items_owner_user_id_fkey",
                        column: x => x.owner_user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "boards",
                schema: "teammy",
                columns: table => new
                {
                    board_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    board_name = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "Board"),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("boards_pkey", x => x.board_id);
                    table.ForeignKey(
                        name: "boards_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "chat_sessions",
                schema: "teammy",
                columns: table => new
                {
                    chat_session_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    type = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "group"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    participant_a = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    participant_b = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    members = table.Column<int>(type: "int", nullable: false, defaultValue: 0),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    last_message = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    is_pinned = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    pinned_at = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("chat_sessions_pkey", x => x.chat_session_id);
                    table.CheckConstraint("ck_chat_sessions_type", "[type] IN ('dm','group','project')");
                    table.ForeignKey(
                        name: "chat_sessions_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "group_feedback",
                schema: "teammy",
                columns: table => new
                {
                    feedback_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    mentor_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    category = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    summary = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    details = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    rating = table.Column<int>(type: "int", nullable: true),
                    blockers = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    next_steps = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "submitted"),
                    acknowledged_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    acknowledged_note = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    acknowledged_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("group_feedback_pkey", x => x.feedback_id);
                    table.CheckConstraint("ck_group_feedback_status", "[status] IN ('submitted','acknowledged','follow_up_requested','resolved')");
                    table.ForeignKey(
                        name: "group_feedback_acknowledged_by_fkey",
                        column: x => x.acknowledged_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "group_feedback_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "group_feedback_mentor_id_fkey",
                        column: x => x.mentor_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "group_feedback_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                });

            migrationBuilder.CreateTable(
                name: "group_members",
                schema: "teammy",
                columns: table => new
                {
                    group_member_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    joined_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    left_at = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("group_members_pkey", x => x.group_member_id);
                    table.CheckConstraint("ck_group_members_status", "[status] IN ('pending','member','leader','left','removed','failed','completed')");
                    table.ForeignKey(
                        name: "group_members_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "group_members_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                    table.ForeignKey(
                        name: "group_members_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "invitations",
                schema: "teammy",
                columns: table => new
                {
                    invitation_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    invitee_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    invited_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "pending"),
                    message = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    responded_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    expires_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    topic_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("invitations_pkey", x => x.invitation_id);
                    table.CheckConstraint("ck_invitations_status", "[status] IN ('pending','accepted','rejected','expired','revoked')");
                    table.ForeignKey(
                        name: "fk_invitations_group",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "invitations_invited_by_fkey",
                        column: x => x.invited_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "invitations_invitee_user_id_fkey",
                        column: x => x.invitee_user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "invitations_topic_id_fkey",
                        column: x => x.topic_id,
                        principalSchema: "teammy",
                        principalTable: "topics",
                        principalColumn: "topic_id");
                });

            migrationBuilder.CreateTable(
                name: "milestones",
                schema: "teammy",
                columns: table => new
                {
                    milestone_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    name = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    target_date = table.Column<DateOnly>(type: "date", nullable: true),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "planned"),
                    completed_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_by = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("milestones_pkey", x => x.milestone_id);
                    table.CheckConstraint("ck_milestones_status", "[status] IN ('planned','in_progress','completed','blocked','archived','slipped')");
                    table.ForeignKey(
                        name: "milestones_created_by_fkey",
                        column: x => x.created_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "milestones_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "recruitment_posts",
                schema: "teammy",
                columns: table => new
                {
                    post_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    semester_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    post_type = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    major_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    position_needed = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    current_members = table.Column<int>(type: "int", nullable: true),
                    status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false, defaultValue: "open"),
                    application_deadline = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    required_skills = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("recruitment_posts_pkey", x => x.post_id);
                    table.CheckConstraint("ck_recruitment_posts_kind", "([post_type] = 'group_hiring' AND [group_id] IS NOT NULL AND [user_id] IS NULL) OR ([post_type] = 'individual' AND [user_id] IS NOT NULL AND [group_id] IS NULL)");
                    table.CheckConstraint("ck_recruitment_posts_status", "[status] IN ('open','closed','expired')");
                    table.ForeignKey(
                        name: "recruitment_posts_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "recruitment_posts_major_id_fkey",
                        column: x => x.major_id,
                        principalSchema: "teammy",
                        principalTable: "majors",
                        principalColumn: "major_id");
                    table.ForeignKey(
                        name: "recruitment_posts_semester_id_fkey",
                        column: x => x.semester_id,
                        principalSchema: "teammy",
                        principalTable: "semesters",
                        principalColumn: "semester_id");
                    table.ForeignKey(
                        name: "recruitment_posts_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "columns",
                schema: "teammy",
                columns: table => new
                {
                    column_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    board_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    column_name = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    position = table.Column<int>(type: "int", nullable: false),
                    is_done = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    due_date = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("columns_pkey", x => x.column_id);
                    table.ForeignKey(
                        name: "columns_board_id_fkey",
                        column: x => x.board_id,
                        principalSchema: "teammy",
                        principalTable: "boards",
                        principalColumn: "board_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "chat_session_participants",
                schema: "teammy",
                columns: table => new
                {
                    chat_session_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    joined_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("chat_session_participants_pkey", x => new { x.chat_session_id, x.user_id });
                    table.ForeignKey(
                        name: "chat_session_participants_session_id_fkey",
                        column: x => x.chat_session_id,
                        principalSchema: "teammy",
                        principalTable: "chat_sessions",
                        principalColumn: "chat_session_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "chat_session_participants_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "messages",
                schema: "teammy",
                columns: table => new
                {
                    message_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    chat_session_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    sender_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    type = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    content = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    is_pinned = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    pinned_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    pinned_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    is_deleted = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    deleted_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    deleted_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("messages_pkey", x => x.message_id);
                    table.ForeignKey(
                        name: "messages_chat_session_id_fkey",
                        column: x => x.chat_session_id,
                        principalSchema: "teammy",
                        principalTable: "chat_sessions",
                        principalColumn: "chat_session_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "messages_deleted_by_fkey",
                        column: x => x.deleted_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "messages_pinned_by_fkey",
                        column: x => x.pinned_by,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "messages_sender_id_fkey",
                        column: x => x.sender_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "group_member_roles",
                schema: "teammy",
                columns: table => new
                {
                    group_member_role_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_member_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    role_name = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    assigned_by = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    assigned_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("group_member_roles_pkey", x => x.group_member_role_id);
                    table.ForeignKey(
                        name: "group_member_roles_group_member_id_fkey",
                        column: x => x.group_member_id,
                        principalSchema: "teammy",
                        principalTable: "group_members",
                        principalColumn: "group_member_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "milestone_items",
                schema: "teammy",
                columns: table => new
                {
                    milestone_item_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    milestone_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    backlog_item_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    added_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("milestone_items_pkey", x => x.milestone_item_id);
                    table.ForeignKey(
                        name: "milestone_items_backlog_item_id_fkey",
                        column: x => x.backlog_item_id,
                        principalSchema: "teammy",
                        principalTable: "backlog_items",
                        principalColumn: "backlog_item_id");
                    table.ForeignKey(
                        name: "milestone_items_milestone_id_fkey",
                        column: x => x.milestone_id,
                        principalSchema: "teammy",
                        principalTable: "milestones",
                        principalColumn: "milestone_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "candidates",
                schema: "teammy",
                columns: table => new
                {
                    candidate_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    post_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    applicant_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    applicant_group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    applied_by_user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    message = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "pending"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("candidates_pkey", x => x.candidate_id);
                    table.CheckConstraint("ck_candidates_status", "[status] IN ('pending','accepted','rejected','withdrawn','expired')");
                    table.ForeignKey(
                        name: "candidates_applicant_group_id_fkey",
                        column: x => x.applicant_group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id");
                    table.ForeignKey(
                        name: "candidates_applicant_user_id_fkey",
                        column: x => x.applicant_user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "candidates_applied_by_user_id_fkey",
                        column: x => x.applied_by_user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "candidates_post_id_fkey",
                        column: x => x.post_id,
                        principalSchema: "teammy",
                        principalTable: "recruitment_posts",
                        principalColumn: "post_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tasks",
                schema: "teammy",
                columns: table => new
                {
                    task_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    column_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    backlog_item_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    priority = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    status = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    due_date = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    sort_order = table.Column<decimal>(type: "decimal(20,6)", precision: 20, scale: 6, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("tasks_pkey", x => x.task_id);
                    table.ForeignKey(
                        name: "tasks_backlog_item_id_fkey",
                        column: x => x.backlog_item_id,
                        principalSchema: "teammy",
                        principalTable: "backlog_items",
                        principalColumn: "backlog_item_id");
                    table.ForeignKey(
                        name: "tasks_column_id_fkey",
                        column: x => x.column_id,
                        principalSchema: "teammy",
                        principalTable: "columns",
                        principalColumn: "column_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "tasks_group_id_fkey",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id");
                });

            migrationBuilder.CreateTable(
                name: "chat_session_reads",
                schema: "teammy",
                columns: table => new
                {
                    chat_session_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    last_read_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    last_read_message_id = table.Column<Guid>(type: "uniqueidentifier", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("chat_session_reads_pkey", x => new { x.chat_session_id, x.user_id });
                    table.ForeignKey(
                        name: "chat_session_reads_last_message_id_fkey",
                        column: x => x.last_read_message_id,
                        principalSchema: "teammy",
                        principalTable: "messages",
                        principalColumn: "message_id");
                    table.ForeignKey(
                        name: "chat_session_reads_session_id_fkey",
                        column: x => x.chat_session_id,
                        principalSchema: "teammy",
                        principalTable: "chat_sessions",
                        principalColumn: "chat_session_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "chat_session_reads_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "comments",
                schema: "teammy",
                columns: table => new
                {
                    comment_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    task_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    content = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("comments_pkey", x => x.comment_id);
                    table.ForeignKey(
                        name: "comments_task_id_fkey",
                        column: x => x.task_id,
                        principalSchema: "teammy",
                        principalTable: "tasks",
                        principalColumn: "task_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "comments_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "task_assignments",
                schema: "teammy",
                columns: table => new
                {
                    task_assignment_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false, defaultValueSql: "NEWID()"),
                    task_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    assigned_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("task_assignments_pkey", x => x.task_assignment_id);
                    table.ForeignKey(
                        name: "task_assignments_task_id_fkey",
                        column: x => x.task_id,
                        principalSchema: "teammy",
                        principalTable: "tasks",
                        principalColumn: "task_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "task_assignments_user_id_fkey",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateIndex(
                name: "ix_activity_logs_actor",
                schema: "teammy",
                table: "activity_logs",
                columns: new[] { "actor_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_activity_logs_group",
                schema: "teammy",
                table: "activity_logs",
                columns: new[] { "group_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_activity_logs_target_user_id",
                schema: "teammy",
                table: "activity_logs",
                column: "target_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_announcements_created_by",
                schema: "teammy",
                table: "announcements",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "IX_announcements_semester_id",
                schema: "teammy",
                table: "announcements",
                column: "semester_id");

            migrationBuilder.CreateIndex(
                name: "IX_backlog_items_created_by",
                schema: "teammy",
                table: "backlog_items",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "ix_backlog_items_group_status",
                schema: "teammy",
                table: "backlog_items",
                columns: new[] { "group_id", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_backlog_items_owner",
                schema: "teammy",
                table: "backlog_items",
                column: "owner_user_id");

            migrationBuilder.CreateIndex(
                name: "boards_group_id_key",
                schema: "teammy",
                table: "boards",
                column: "group_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_candidates_applicant_group_id",
                schema: "teammy",
                table: "candidates",
                column: "applicant_group_id");

            migrationBuilder.CreateIndex(
                name: "IX_candidates_applicant_user_id",
                schema: "teammy",
                table: "candidates",
                column: "applicant_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_candidates_applied_by_user_id",
                schema: "teammy",
                table: "candidates",
                column: "applied_by_user_id");

            migrationBuilder.CreateIndex(
                name: "ux_cand_post_group",
                schema: "teammy",
                table: "candidates",
                columns: new[] { "post_id", "applicant_group_id" },
                unique: true,
                filter: "[applicant_group_id] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ux_cand_post_user",
                schema: "teammy",
                table: "candidates",
                columns: new[] { "post_id", "applicant_user_id" },
                unique: true,
                filter: "[applicant_user_id] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_chat_session_participants_user",
                schema: "teammy",
                table: "chat_session_participants",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_chat_session_reads_last_read_message_id",
                schema: "teammy",
                table: "chat_session_reads",
                column: "last_read_message_id");

            migrationBuilder.CreateIndex(
                name: "ix_chat_session_reads_user",
                schema: "teammy",
                table: "chat_session_reads",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ux_chat_dm_pair",
                schema: "teammy",
                table: "chat_sessions",
                columns: new[] { "participant_a", "participant_b" },
                unique: true,
                filter: "[type] = 'dm'");

            migrationBuilder.CreateIndex(
                name: "ux_chat_project_single",
                schema: "teammy",
                table: "chat_sessions",
                column: "group_id",
                unique: true,
                filter: "[type] = 'project'");

            migrationBuilder.CreateIndex(
                name: "columns_board_id_column_name_key",
                schema: "teammy",
                table: "columns",
                columns: new[] { "board_id", "column_name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "columns_board_id_position_key",
                schema: "teammy",
                table: "columns",
                columns: new[] { "board_id", "position" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_comments_task_id",
                schema: "teammy",
                table: "comments",
                column: "task_id");

            migrationBuilder.CreateIndex(
                name: "IX_comments_user_id",
                schema: "teammy",
                table: "comments",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_group_feedback_acknowledged_by",
                schema: "teammy",
                table: "group_feedback",
                column: "acknowledged_by");

            migrationBuilder.CreateIndex(
                name: "ix_group_feedback_group",
                schema: "teammy",
                table: "group_feedback",
                columns: new[] { "group_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_group_feedback_mentor",
                schema: "teammy",
                table: "group_feedback",
                columns: new[] { "mentor_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "IX_group_feedback_semester_id",
                schema: "teammy",
                table: "group_feedback",
                column: "semester_id");

            migrationBuilder.CreateIndex(
                name: "ux_group_member_role",
                schema: "teammy",
                table: "group_member_roles",
                columns: new[] { "group_member_id", "role_name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_group_members_semester_id",
                schema: "teammy",
                table: "group_members",
                column: "semester_id");

            migrationBuilder.CreateIndex(
                name: "ux_group_single_leader",
                schema: "teammy",
                table: "group_members",
                column: "group_id",
                unique: true,
                filter: "[status] = 'leader'");

            migrationBuilder.CreateIndex(
                name: "ux_member_user_semester_active",
                schema: "teammy",
                table: "group_members",
                columns: new[] { "user_id", "semester_id" },
                unique: true,
                filter: "[status] IN ('pending','member','leader')");

            migrationBuilder.CreateIndex(
                name: "groups_semester_id_name_key",
                schema: "teammy",
                table: "groups",
                columns: new[] { "semester_id", "name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_groups_major_id",
                schema: "teammy",
                table: "groups",
                column: "major_id");

            migrationBuilder.CreateIndex(
                name: "IX_groups_mentor_id",
                schema: "teammy",
                table: "groups",
                column: "mentor_id");

            migrationBuilder.CreateIndex(
                name: "ux_group_unique_topic",
                schema: "teammy",
                table: "groups",
                column: "topic_id",
                unique: true,
                filter: "[topic_id] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_invitations_invited_by",
                schema: "teammy",
                table: "invitations",
                column: "invited_by");

            migrationBuilder.CreateIndex(
                name: "IX_invitations_invitee_user_id",
                schema: "teammy",
                table: "invitations",
                column: "invitee_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_invitations_topic_id",
                schema: "teammy",
                table: "invitations",
                column: "topic_id");

            migrationBuilder.CreateIndex(
                name: "ux_invite_pending_per_user",
                schema: "teammy",
                table: "invitations",
                columns: new[] { "group_id", "invitee_user_id" },
                unique: true,
                filter: "[status] = 'pending'");

            migrationBuilder.CreateIndex(
                name: "majors_major_name_key",
                schema: "teammy",
                table: "majors",
                column: "major_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_messages_deleted_by",
                schema: "teammy",
                table: "messages",
                column: "deleted_by");

            migrationBuilder.CreateIndex(
                name: "IX_messages_pinned_by",
                schema: "teammy",
                table: "messages",
                column: "pinned_by");

            migrationBuilder.CreateIndex(
                name: "IX_messages_sender_id",
                schema: "teammy",
                table: "messages",
                column: "sender_id");

            migrationBuilder.CreateIndex(
                name: "ix_messages_session_created",
                schema: "teammy",
                table: "messages",
                columns: new[] { "chat_session_id", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "milestone_items_milestone_id_backlog_item_id_key",
                schema: "teammy",
                table: "milestone_items",
                columns: new[] { "milestone_id", "backlog_item_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_milestone_items_backlog",
                schema: "teammy",
                table: "milestone_items",
                column: "backlog_item_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_milestones_created_by",
                schema: "teammy",
                table: "milestones",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "ix_milestones_group_status",
                schema: "teammy",
                table: "milestones",
                columns: new[] { "group_id", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_milestones_target_date",
                schema: "teammy",
                table: "milestones",
                column: "target_date");

            migrationBuilder.CreateIndex(
                name: "position_list_major_id_position_name_key",
                schema: "teammy",
                table: "position_list",
                columns: new[] { "major_id", "position_name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_posts_semester_status_type",
                schema: "teammy",
                table: "recruitment_posts",
                columns: new[] { "semester_id", "status", "post_type" });

            migrationBuilder.CreateIndex(
                name: "IX_recruitment_posts_group_id",
                schema: "teammy",
                table: "recruitment_posts",
                column: "group_id");

            migrationBuilder.CreateIndex(
                name: "IX_recruitment_posts_major_id",
                schema: "teammy",
                table: "recruitment_posts",
                column: "major_id");

            migrationBuilder.CreateIndex(
                name: "IX_recruitment_posts_user_id",
                schema: "teammy",
                table: "recruitment_posts",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "roles_name_key",
                schema: "teammy",
                table: "roles",
                column: "name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_semesters_season_year",
                schema: "teammy",
                table: "semesters",
                columns: new[] { "season", "year" },
                unique: true,
                filter: "[year] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_skill_aliases_token",
                schema: "teammy",
                table: "skill_aliases",
                column: "token");

            migrationBuilder.CreateIndex(
                name: "IX_student_semesters_semester_id",
                schema: "teammy",
                table: "student_semesters",
                column: "semester_id");

            migrationBuilder.CreateIndex(
                name: "ux_student_semesters_current",
                schema: "teammy",
                table: "student_semesters",
                column: "user_id",
                unique: true,
                filter: "[is_current] = 1");

            migrationBuilder.CreateIndex(
                name: "IX_task_assignments_user_id",
                schema: "teammy",
                table: "task_assignments",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "task_assignments_task_id_user_id_key",
                schema: "teammy",
                table: "task_assignments",
                columns: new[] { "task_id", "user_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "idx_tasks_column_sort",
                schema: "teammy",
                table: "tasks",
                columns: new[] { "column_id", "sort_order" });

            migrationBuilder.CreateIndex(
                name: "IX_tasks_group_id",
                schema: "teammy",
                table: "tasks",
                column: "group_id");

            migrationBuilder.CreateIndex(
                name: "ux_tasks_backlog_item",
                schema: "teammy",
                table: "tasks",
                column: "backlog_item_id",
                unique: true,
                filter: "[backlog_item_id] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_topics_created_by",
                schema: "teammy",
                table: "topics",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "IX_topics_major_id",
                schema: "teammy",
                table: "topics",
                column: "major_id");

            migrationBuilder.CreateIndex(
                name: "topics_semester_id_title_key",
                schema: "teammy",
                table: "topics",
                columns: new[] { "semester_id", "title" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_topics_mentor_mentor_id",
                schema: "teammy",
                table: "topics_mentor",
                column: "mentor_id");

            migrationBuilder.CreateIndex(
                name: "ix_reports_status",
                schema: "teammy",
                table: "user_reports",
                columns: new[] { "status", "created_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_reports_target",
                schema: "teammy",
                table: "user_reports",
                columns: new[] { "target_type", "target_id" });

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_assigned_to",
                schema: "teammy",
                table: "user_reports",
                column: "assigned_to");

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_reporter_id",
                schema: "teammy",
                table: "user_reports",
                column: "reporter_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_reports_semester_id",
                schema: "teammy",
                table: "user_reports",
                column: "semester_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_roles_role_id",
                schema: "teammy",
                table: "user_roles",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "user_roles_user_id_role_id_key",
                schema: "teammy",
                table: "user_roles",
                columns: new[] { "user_id", "role_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_users_desired_position_id",
                schema: "teammy",
                table: "users",
                column: "desired_position_id");

            migrationBuilder.CreateIndex(
                name: "IX_users_major_id",
                schema: "teammy",
                table: "users",
                column: "major_id");

            migrationBuilder.CreateIndex(
                name: "users_email_key",
                schema: "teammy",
                table: "users",
                column: "email",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "activity_logs",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "announcements",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "candidates",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "chat_session_participants",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "chat_session_reads",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "comments",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "group_feedback",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "group_member_roles",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "invitations",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "milestone_items",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "semester_policy",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "skill_aliases",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "student_semesters",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "task_assignments",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "topics_mentor",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "user_reports",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "user_roles",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "recruitment_posts",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "messages",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "group_members",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "milestones",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "skill_dictionary",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "tasks",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "roles",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "chat_sessions",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "backlog_items",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "columns",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "boards",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "groups",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "topics",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "users",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "semesters",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "position_list",
                schema: "teammy");

            migrationBuilder.DropTable(
                name: "majors",
                schema: "teammy");
        }
    }
}
