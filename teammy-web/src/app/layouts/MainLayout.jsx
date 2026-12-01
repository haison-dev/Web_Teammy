import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import ScrollToTop from "./ScrollToTop";

const MainLayout = ({ children }) => {

  return (
    <div className="min-h-screen relative bg-[#f9fafb]">
      <Navbar />
      <main className="flex-1">{children || <Outlet />}</main>
      <Footer />
      <ScrollToTop />
    </div>
  );
};

export default MainLayout;
