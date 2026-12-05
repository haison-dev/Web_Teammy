const extractPersonId = (entity) => {
  if (!entity) return "";
  if (typeof entity === "string") return entity;
  return (
    entity.id ||
    entity.userId ||
    entity.userID ||
    entity.memberId ||
    entity.memberID ||
    entity.user?.id ||
    entity.user?.userId ||
    entity.accountId ||
    entity.email ||
    ""
  );
};

const extractPersonName = (entity) => {
  if (!entity) return "";
  if (typeof entity === "string") return entity;
  return (
    entity.displayName ||
    entity.name ||
    entity.fullName ||
    entity.user?.displayName ||
    entity.user?.name ||
    entity.email ||
    entity.username ||
    entity.id ||
    ""
  );
};

const normalizePersonEntity = (entity) => {
  const id = extractPersonId(entity);
  if (!id) return null;
  if (typeof entity === "string") {
    return {
      id,
      name: entity,
      email: "",
      avatarUrl: "",
    };
  }
  return {
    id,
    name: extractPersonName(entity),
    email: entity.email || entity.user?.email || "",
    avatarUrl:
      entity.avatarUrl ||
      entity.avatarURL ||
      entity.photoUrl ||
      entity.photoURL ||
      entity.user?.avatarUrl ||
      entity.user?.avatarURL ||
      "",
  };
};

export const normalizePersonList = (list) => {
  if (!list) return [];
  const source = Array.isArray(list) ? list : [list];
  return source.map(normalizePersonEntity).filter(Boolean);
};

export const mapAssigneesWithMembers = (assignees = [], members = []) => {
  if (!Array.isArray(assignees)) return [];
  return assignees.map((a) => {
    const id = extractPersonId(a);
    if (!id) return a;
    const matched =
      members.find(
        (m) =>
          normalizeKey(m.id) === normalizeKey(id) ||
          normalizeKey(m.userId) === normalizeKey(id) ||
          normalizeKey(m.email) === normalizeKey(id)
      ) || null;
    if (matched) {
      return {
        id: matched.id || id,
        name: extractPersonName(matched) || extractPersonName(a) || id,
        email: matched.email || matched.user?.email || "",
        avatarUrl:
          matched.avatarUrl ||
          matched.avatarURL ||
          matched.photoUrl ||
          matched.photoURL ||
          matched.user?.avatarUrl ||
          matched.user?.avatarURL ||
          "",
      };
    }
    return normalizePersonEntity(a) || { id, name: id, email: "", avatarUrl: "" };
  });
};

export const normalizeCommentsList = (data) => {
  if (!data) return [];
  let list = [];
  if (Array.isArray(data)) {
    list = data;
  } else if (Array.isArray(data?.data)) {
    list = data.data;
  } else if (Array.isArray(data?.items)) {
    list = data.items;
  } else if (Array.isArray(data?.results)) {
    list = data.results;
  }
  return list.map((comment, index) => ({
    id:
      comment.id ||
      comment.commentId ||
      comment._id ||
      `comment-${index}`,
    userId:
      comment.userId ||
      comment.ownerId ||
      comment.memberId ||
      comment.authorId ||
      comment.user?.id ||
      comment.user?.userId ||
      comment.user?.userID ||
      comment.createdById ||
      comment.createdBy ||
      "",
    content: comment.content || comment.text || "",
    displayName:
      comment.displayName ||
      comment.user?.displayName ||
      comment.user?.name ||
      comment.createdBy ||
      comment.author ||
      comment.userName ||
      "",
    createdBy:
      comment.createdBy ||
      comment.author ||
      comment.user?.displayName ||
      comment.user?.name ||
      comment.userName ||
      "",
    createdAt:
      comment.createdAt ||
      comment.created_at ||
      comment.when ||
      comment.updatedAt ||
      "",
    avatarUrl:
      comment.avatarUrl ||
      comment.avatarURL ||
      comment.authorAvatar ||
      comment.user?.avatarUrl ||
      comment.user?.avatarURL ||
      "",
    authorAvatar:
      comment.avatarUrl ||
      comment.avatarURL ||
      comment.authorAvatar ||
      comment.user?.avatarUrl ||
      comment.user?.avatarURL ||
      "",
  }));
};

export const normalizeKey = (value) =>
  (value || "").toString().trim().toLowerCase();

const findMemberByUserId = (members = [], userId = "") => {
  if (!userId) return null;
  const key = normalizeKey(userId);
  return members.find((member) => {
    const candidates = [
      member.id,
      member.userId,
      member.userID,
      member.memberId,
      member.email,
    ];
    return candidates.some((candidate) => normalizeKey(candidate) === key);
  });
};

export const enrichCommentsWithMembers = (comments = [], members = []) => {
  if (!Array.isArray(comments)) return [];
  return comments.map((comment) => {
    const member = findMemberByUserId(members, comment.userId);
    // Prioritize displayName and avatarUrl from comment data
    const displayName = comment.displayName || comment.createdBy || "";
    const avatarUrl = comment.avatarUrl || comment.authorAvatar || "";

    if (!member) {
      return {
        ...comment,
        displayName: displayName || comment.userId || "Unknown",
        createdBy: displayName || comment.userId || "Unknown",
        avatarUrl: avatarUrl,
        authorAvatar: avatarUrl,
      };
    }
    return {
      ...comment,
      displayName: displayName ||
        member.name ||
        member.displayName ||
        member.fullName ||
        member.email ||
        comment.userId ||
        "Unknown",
      createdBy: displayName ||
        member.name ||
        member.displayName ||
        member.fullName ||
        member.email ||
        comment.userId ||
        "Unknown",
      avatarUrl: avatarUrl || member.avatarUrl || "",
      authorAvatar: avatarUrl || member.avatarUrl || "",
      authorEmail: member.email || "",
    };
  });
};

export const commentsMetaEqual = (a = [], b = []) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].createdBy !== b[i].createdBy ||
      (a[i].authorAvatar || "") !== (b[i].authorAvatar || "") ||
      (a[i].authorEmail || "") !== (b[i].authorEmail || "")
    ) {
      return false;
    }
  }
  return true;
};

export const buildStateFromApi = (data, groupMembers) => {
  const normalizeStatusFromColumn = (value = "") =>
    value.toLowerCase().replace(/\s+/g, "_");
  const colState = {};
  const metaState = {};
  if (data?.columns && Array.isArray(data.columns)) {
    data.columns.forEach((col) => {
      const key = col.id || col.columnId || col.name || col.columnName;
      if (!key) return;
      const columnStatus =
        normalizeStatusFromColumn(col.columnName || col.name || key);
      const tasks = col.tasks || col.taskResponses || [];
      colState[key] = tasks.map((t) => ({
        id: t.id || t.taskId,
        columnId: key,
        title: t.title || "",
        description: t.description || "",
        priority: (t.priority || "").toLowerCase(),
        status: columnStatus || t.status || "",
        dueDate: t.dueDate || "",
        assignees: mapAssigneesWithMembers(
          normalizePersonList(t.assignees),
          groupMembers
        ),
        comments: enrichCommentsWithMembers(
          normalizeCommentsList(t.comments),
          groupMembers
        ),
        // Bảng trả số bình luận; nội dung bình luận chỉ tải khi mở task.
        commentCount: Number(t.commentCount ?? 0),
      }));
      metaState[key] = {
        title: col.columnName || col.name || key,
        isDone: !!col.isDone,
        dueDate: col.dueDate || null,
        position: col.position || 0,
      };
    });
  }
  return { colState, metaState };
};
