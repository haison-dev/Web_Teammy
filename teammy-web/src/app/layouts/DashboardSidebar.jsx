import React, { useState } from "react";
import { Layout, Menu, Button, Tooltip } from "antd";
import { Link, useLocation } from "react-router-dom";
import { getRoleMenus } from "./roleMenus";
import { getTranslation } from "@/shared/i18n/translations";
import { useLanguageStore } from "@/shared/stores/languageStore";
import { LogOutIcon } from "lucide-react";

const { Sider } = Layout;

const DashboardSidebar = ({ role, collapsed: collapsedProp, onToggle, onLogout }) => {
  const location = useLocation();
  const language = useLanguageStore((state) => state.language);
  const menus = getRoleMenus(role, language);
  const [collapsed, setCollapsed] = useState(false);

  const isCollapsed =
    typeof collapsedProp === "boolean" ? collapsedProp : collapsed;

  return (
    <Sider
      width={240}
      theme="light"
      collapsible
      collapsed={isCollapsed}
      trigger={null}
      collapsedWidth={64}
      breakpoint="md"
      onBreakpoint={(broken) => setCollapsed(broken)}
      onCollapse={(c) => {
        setCollapsed(c);
        onToggle?.();
      }}
      className="border-r border-gray-100 relative flex flex-col"
    >
      <div className="flex items-center justify-center px-4 py-4 border-b border-gray-100">
        <div
          className={`font-black text-gray-800 leading-tight transition-all ${
            isCollapsed ? "text-2xl" : "text-2xl"
          }`}
        >
          {isCollapsed ? "T." : "Teammy."}
        </div>
      </div>

      <Menu
        mode="inline"
        selectedKeys={[location.pathname]}
        className="mt-2 flex-1"
        items={menus.map((m) => {
          const isActive = location.pathname === m.path;
          return {
            key: m.path,
            icon: m.icon,
            label: <Link to={m.path}>{m.label}</Link>,
            className: `!rounded-md ${
              isActive ? "bg-orange-50 text-white-600" : "hover:text-white"
            }`,
          };
        })}
      />

      <div className="absolute bottom-3 left-0 w-full flex justify-center">
        <Tooltip
          title={!isCollapsed ? "" : getTranslation("logout", language)}
          placement="right"
        >
          <Button
            type="text"
            icon={<LogOutIcon size="1em" style={{ color: "red" }} />}
            onClick={onLogout}
            className={`flex items-center justify-center ${
              !isCollapsed ? "w-[200px]" : "w-full"
            } hover:text-red-500`}
          >
            {!isCollapsed && (
              <span className="text-gray-700">
                {getTranslation("logout", language)}
              </span>
            )}
          </Button>
        </Tooltip>
      </div>
    </Sider>
  );
};

export default DashboardSidebar;
