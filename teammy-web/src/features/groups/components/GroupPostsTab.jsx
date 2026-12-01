import React from "react";
import GroupPostsList from "./GroupPostsList";
import { useAuthStore } from "@/features/auth/store/authStore";


export default function GroupPostsTab({ groupId, groupData }) {
  const userInfo = useAuthStore((state) => state.userInfo);

  const isLeader = groupData?.leader?.userId === userInfo?.userId;

  return (
    <GroupPostsList 
      groupId={groupId} 
      isLeader={isLeader}
    />
  );
}
