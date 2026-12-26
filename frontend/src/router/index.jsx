import { useCallback, useEffect, startTransition, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { fetchUsers } from '../api'
import AccountSection from '../pages/AccountSection/AccountSection'
import HomePage from '../pages/HomePage/HomePage'
import LoginPage from '../pages/LoginPage/LoginPage'
import MaterialSection from '../pages/MaterialSection/MaterialSection'
import ModelingSection from '../pages/ModelingSection/ModelingSection'
import UploadSection from '../pages/UploadSection/UploadSection'
import OrderSection from '../pages/OrderSection/OrderSection'
import OverviewSection from '../pages/OverviewSection/OverviewSection'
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

  // 账号信息更新后同步当前登录用户（如顶栏头像、账号名）
  const handleUserUpdated = useCallback((updated) => {
    if (!updated?.id) return
    setUser((previous) => {
      if (!previous) return previous
      // 账号 ID 迁移后本地缓存可能仍是旧 ID，这里同时按账号名匹配当前登录用户
      const sameId = String(previous.id) === String(updated.id)
      const sameName = Boolean(previous.username) && previous.username === updated.username
      if (!sameId && !sameName) return previous
      const next = { ...previous, ...updated }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  // 进入页面时从后端同步当前账号最新信息，避免本地缓存中的头像、ID 等字段过期
  useEffect(() => {
    if (!user?.id || !user?.username) return undefined
    let cancelled = false
    fetchUsers({ current: 1, size: 20, keyword: user.username, pagination: true })
      .then((result) => {
        if (cancelled) return
        const records = result?.records ?? []
        const matched =
          records.find((item) => String(item.id) === String(user.id)) ??
          records.find((item) => item.username === user.username)
        if (matched) handleUserUpdated(matched)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [handleUserUpdated, user?.id, user?.username])

  return (
    <Routes>
      <Route element={<Navigate replace to="/homePage" />} path="/" />
      <Route
        element={
          <HomePage
            onLogin={() => navigate('/login')}
            onLogout={handleLogout}
            onWorkspace={() => navigate('/workspace')}
            user={user}
          />
        }
        path="/homePage"
      />
      <Route
        element={
          user ? (
            <WorkspacePage onLogout={handleLogout} onUserUpdated={handleUserUpdated} user={user} />
          ) : (
            <Navigate replace to="/login" />
          )
        }
        path="/workspace"
      >
        <Route element={<Navigate replace to="/workspace/overview" />} index />
        <Route element={<AccountSection />} path="account" />
        <Route element={<MaterialSection />} path="material" />
        <Route element={<ModelingSection />} path="modeling" />
        <Route element={<OrderSection />} path="order" />
        <Route element={<OverviewSection />} path="overview" />
        <Route element={<RoleSection />} path="role" />
        <Route element={<UploadSection />} path="upload" />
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
