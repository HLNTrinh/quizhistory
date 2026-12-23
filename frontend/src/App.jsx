import { useEffect, useState } from "react";
import BrandMark from "./components/BrandMark.jsx";
import { api, adminApi, clearAdminToken, readAdminToken, readToken } from "./lib/api.js";
import HomePage from "./pages/home/HomePage.jsx";
import GamePage from "./pages/user/GamePage.jsx";
import LeaderboardPage from "./pages/user/LeaderboardPage.jsx";
import LoginPage from "./pages/user/LoginPage.jsx";
import MaterialsPage from "./pages/user/MaterialsPage.jsx";
import PackagesPage from "./pages/user/PackagesPage.jsx";
import ProfilePage from "./pages/user/ProfilePage.jsx";
import StudyHomePage from "./pages/user/StudyHomePage.jsx";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage.jsx";
import AdminLoginPage from "./pages/admin/AdminLoginPage.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [pathname, setPathname] = useState(window.location.pathname);
  const [adminUser, setAdminUser] = useState(null);
  const [checkingAdminSession, setCheckingAdminSession] = useState(() => Boolean(readAdminToken()));

  useEffect(() => {
    const syncPathname = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", syncPathname);
    return () => window.removeEventListener("popstate", syncPathname);
  }, []);

  function navigate(path) {
    const targetUrl = path || "/";
    if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
      window.history.pushState({}, "", targetUrl);
    }
    setPathname(window.location.pathname);
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    if (!readToken()) {
      setCheckingSession(false);
      return;
    }
    api("/auth/me")
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => {
        localStorage.removeItem("quizhistory-token");
        sessionStorage.removeItem("quizhistory-token");
      })
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!readAdminToken()) {
      setCheckingAdminSession(false);
      return;
    }
    adminApi("/admin/auth/me")
      .then(({ user: currentAdmin }) => setAdminUser(currentAdmin))
      .catch(() => clearAdminToken())
      .finally(() => setCheckingAdminSession(false));
  }, []);

  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  useEffect(() => {
    if (!isAdminPath) return;
    if (adminUser && pathname === "/admin/login") navigate("/admin");
  }, [pathname, adminUser, isAdminPath]);

  function adminLogout() {
    clearAdminToken();
    setAdminUser(null);
    navigate("/admin/login");
  }

  function logout() {
    localStorage.removeItem("quizhistory-token");
    sessionStorage.removeItem("quizhistory-token");
    setUser(null);
    navigate("/");
  }

  if (isAdminPath) {
    if (checkingAdminSession) {
      return <div className="session-loading"><BrandMark /> Đang xác thực phiên quản trị...</div>;
    }
    if (!adminUser) {
      return <AdminLoginPage
        onAuthenticated={(currentAdmin) => { setAdminUser(currentAdmin); navigate("/admin"); }}
        onExit={() => navigate("/")}
      />;
    }
    return <AdminDashboardPage admin={adminUser} onLogout={adminLogout} onNavigate={navigate} />;
  }
  if (checkingSession) return <div className="session-loading"><BrandMark /> Đang xác thực phiên học tập...</div>;
  if (user && (pathname === "/packages" || pathname.startsWith("/packages/"))) {
    const packageId = pathname.startsWith("/packages/") ? pathname.slice("/packages/".length) : null;
    return <PackagesPage user={user} onLogout={logout} onNavigate={navigate} packageId={packageId} />;
  }
  if (user && (pathname === "/materials" || pathname.startsWith("/materials/") || pathname === "/review" || pathname.startsWith("/review/"))) {
    const params = new URLSearchParams(window.location.search);
    const initialMaterialSlug = params.get("material") || "";
    let initialTab = "library";
    let materialSlug = null;

    if (pathname === "/materials/mistakes" || pathname === "/review" || pathname === "/review/mistakes") {
      initialTab = "mistakes";
    } else if (pathname === "/materials/flashcards" || pathname === "/review/flashcards") {
      initialTab = "flashcards";
    } else if (pathname.startsWith("/materials/")) {
      const rawSlug = pathname.slice("/materials/".length);
      materialSlug = rawSlug ? decodeURIComponent(rawSlug) : null;
    }

    return <MaterialsPage
      user={user}
      onLogout={logout}
      onNavigate={navigate}
      materialSlug={materialSlug}
      initialTab={initialTab}
      initialMaterialSlug={initialMaterialSlug}
    />;
  }
  if (user && pathname === "/profile") {
    function updateUser(currentUser, token) {
      setUser(currentUser);
      const storage = localStorage.getItem("quizhistory-token") ? localStorage : sessionStorage;
      storage.setItem("quizhistory-token", token);
    }
    return <ProfilePage user={user} onUpdateUser={updateUser} onLogout={logout} onNavigate={navigate} />;
  }
  if (user && pathname === "/leaderboard") {
    return <LeaderboardPage user={user} onLogout={logout} onNavigate={navigate} />;
  }
  if (user && pathname === "/game") {
    return <GamePage user={user} onLogout={logout} onNavigate={navigate} />;
  }
  if (user && pathname !== "/") return <StudyHomePage user={user} onLogout={logout} onNavigate={navigate} />;
  if (pathname === "/login" || pathname === "/register" || pathname === "/app" || pathname === "/game" || pathname === "/materials" || pathname.startsWith("/materials/") || pathname === "/review" || pathname.startsWith("/review/")) {
    return <LoginPage
      initialMode={pathname === "/register" ? "register" : "login"}
      onLogin={(currentUser) => {
        setUser(currentUser);
        const returnTo = (pathname === "/game" || pathname.startsWith("/materials") || pathname.startsWith("/review"))
          ? `${pathname}${window.location.search}`
          : "/app";
        navigate(returnTo);
      }}
    />;
  }
  return <HomePage
    onLogin={() => navigate("/login")}
    onSignup={() => navigate("/register")}
    onStartFree={() => navigate(user ? "/app" : "/login")}
    onNavigate={navigate}
  />;
}