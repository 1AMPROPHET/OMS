import { startTransition, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import AccountSection from '../pages/AccountSection/AccountSection'
import HomePage from '../pages/HomePage/HomePage'
import LoginPage from '../pages/LoginPage/LoginPage'
import RoleSection from '../pages/RoleSection/RoleSection'
import WorkspacePage from '../pages/WorkspacePage/WorkspacePage'
import WorkspaceSection from '../pages/WorkspaceSection/WorkspaceSection'

const STORAGE_KEY = 'oms.user'

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

export default function AppRouter() {
  const [user, setUser] = useState(readStoredUser)
  const navigate = useNavigate()

  const handleLogin = (nextUser) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser))
    setUser(nextUser)
    navigate('/workspace', { replace: true })
  }

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY)
    // 与路由跳转放在同一 transition 中提交，避免停留在 /workspace 时先触发未登录守卫跳去 /login
    startTransition(() => {
      setUser(null)
      navigate('/homePage', { replace: true })
    })
  }

  return (
    <Routes>
      <Route element={<Navigate replace to="/homePage" />} path="/" />
      <Route
        element={
          <HomePage
            onLogin={() => navigate('/login')}
            onWorkspace={() => navigate('/workspace')}
            user={user}
          />
        }
        path="/homePage"
      />
      <Route
        element={
          user ? (
            <WorkspacePage onLogout={handleLogout} user={user} />
          ) : (
            <Navigate replace to="/login" />
          )
        }
        path="/workspace"
      >
        <Route element={<Navigate replace to="/workspace/overview" />} index />
        <Route element={<AccountSection />} path="account" />
        <Route element={<RoleSection />} path="role" />
        <Route element={<WorkspaceSection />} path=":section" />
      </Route>
      <Route
        element={
          user ? (
            <Navigate replace to="/workspace" />
          ) : (
            <LoginPage onBack={() => navigate('/homePage')} onLogin={handleLogin} />
          )
        }
        path="/login"
      />
      <Route element={<Navigate replace to="/homePage" />} path="*" />
    </Routes>
  )
}
