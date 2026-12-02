import React, { useState } from "react";
import { Layout } from "antd";
import DashboardSidebar from "./DashboardSidebar";
import DashboardHeader from "./DashboardHeader";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";

const { Content } = Layout;

const DashboardLayout = ({ role }) => {
  const [collapsed, setCollapsed] = useState(false);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const location = useLocation();

  const isMessagesPage = location.pathname.includes("/messages");

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <Layout className="h-screen overflow-hidden">
      {" "}
      <DashboardSidebar
        role={role}
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
        onLogout={handleLogout}
      />
      <Layout className="flex flex-col h-screen">
        <DashboardHeader
          role={role}
          collapsed={collapsed}
          onToggle={() => setCollapsed((v) => !v)}
        />

        <Content
          className={`overflow-y-auto bg-white ${!isMessagesPage ? "p-8" : ""}`}
          style={{
            height: "calc(100vh - 64px)",
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default DashboardLayout;
