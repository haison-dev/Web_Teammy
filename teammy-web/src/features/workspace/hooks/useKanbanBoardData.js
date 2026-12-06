import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { buildStateFromApi, commentsMetaEqual, enrichCommentsWithMembers, normalizePersonList } from "@/features/workspace/utils/kanbanDataUtils";
import { queryClient } from "@/shared/api/queryClient";

export function useKanbanBoardData(groupId, canRead) {
  const [columns, setColumns] = useState({});
  const [columnMeta, setColumnMeta] = useState({});
  const [groupMembers, setGroupMembers] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const scope = useMemo(() => ({ groupId, canRead }), [groupId, canRead]);
  const activeScope = useRef(null);
  const columnsRef = useRef({});
  const membersRef = useRef([]);

  useEffect(() => {
    columnsRef.current = columns;
  }, [columns]);

  const fetchBoard = useCallback(async ({ showLoading = true } = {}) => {
    if (!scope.groupId || !scope.canRead || activeScope.current !== scope) return;
    const { groupId } = scope;
    const cached = showLoading ? queryClient.getQueryData(workspaceKeys.board(groupId)) : undefined;
    if (cached) {
      const { colState, metaState } = buildStateFromApi(cached, membersRef.current);
      setColumns(colState);
      setColumnMeta(metaState);
    } else if (showLoading) {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await queryClient.fetchQuery({ ...workspaceQueries.board(groupId), staleTime: 0 });
      if (activeScope.current !== scope) return;
      const { colState, metaState } = buildStateFromApi(data, membersRef.current);
      const comments = new Map(Object.values(columnsRef.current).flat().map((task) => [task.id, task.comments]));
      for (const task of Object.values(colState).flat()) {
        if (comments.has(task.id)) task.comments = comments.get(task.id);
      }

      setColumns(colState);
      setColumnMeta(metaState);
      setSelectedTask((previous) => {
        if (!previous) return previous;
        const fresh = Object.values(colState).flat().find((task) => task.id === previous.id);
        return fresh ? { ...previous, ...fresh, comments: previous.comments } : null;
      });
      if (!showLoading) {
        queryClient.invalidateQueries({ queryKey: groupKeys.project(groupId) });
        queryClient.invalidateQueries({ queryKey: workspaceKeys.boardList(groupId) });
        queryClient.invalidateQueries({ queryKey: workspaceKeys.performance(groupId) });
      }
    } catch {
      if (activeScope.current !== scope) return;
      setError("Không tải được bảng công việc.");
      if (!cached) {
        setColumns({});
        setColumnMeta({});
      }
    } finally {
      if (showLoading && activeScope.current === scope) setLoading(false);
    }
  }, [scope]);

  const fetchGroupMembers = useCallback(async () => {
    if (!scope.groupId || !scope.canRead || activeScope.current !== scope) return [];
    let members = [];
    try {
      members = normalizePersonList(await queryClient.fetchQuery(groupQueries.members(scope.groupId)));
    } catch {
      // Bảng vẫn sử dụng được khi danh sách thành viên chưa tải được.
    }
    if (activeScope.current !== scope) return [];
    membersRef.current = members;
    setGroupMembers(members);
    return members;
  }, [scope]);

  useEffect(() => {
    activeScope.current = scope;
    columnsRef.current = {};
    membersRef.current = [];
    setColumns({});
    setColumnMeta({});
    setGroupMembers([]);
    setSelectedTask(null);
    setLoading(false);
    setError(null);

    void fetchBoard();
    void fetchGroupMembers();
    return () => { activeScope.current = null; };
  }, [scope, fetchBoard, fetchGroupMembers]);

  useEffect(() => {
    if (!groupMembers.length) return;
    const enrich = (task) => {
      const comments = enrichCommentsWithMembers(task.comments || [], groupMembers);
      return commentsMetaEqual(task.comments || [], comments) ? task : { ...task, comments };
    };
    setColumns((previous) => {
      let changed = false;
      const entries = Object.entries(previous).map(([id, tasks]) => [id, tasks.map((task) => {
        const updated = enrich(task);
        if (updated !== task) changed = true;
        return updated;
      })]);
      return changed ? Object.fromEntries(entries) : previous;
    });
    setSelectedTask((previous) => previous && enrich(previous));
  }, [groupMembers]);

  return {
    columns, setColumns, columnMeta, setColumnMeta, selectedTask, setSelectedTask,
    groupMembers, loading, error, fetchBoard, fetchGroupMembers,
  };
}
