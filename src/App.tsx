import { Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './features/auth/AuthProvider'
import { LoginPage } from './features/auth/LoginPage'
import { ProtectedRoute } from './features/auth/ProtectedRoute'
import { CalendarManagementPage } from './features/calendar/CalendarManagementPage'
import { CalendarPage } from './features/calendar/CalendarPage'
import { useAuth } from './features/auth/useAuth'
import { AppLayout } from './layouts/AppLayout'
import { features } from './config/features'
import { DataManagementPage } from './pages/DataManagementPage'
import { StudentFilePage } from './features/students/StudentFilePage'
import { StudentsPage } from './features/students/StudentsPage'
import { HomePage } from './pages/HomePage'
import { PerformancePage } from './pages/PerformancePage'
import { ProfilePage } from './pages/ProfilePage'
import { TodayPage } from './pages/TodayPage'

function AuthenticatedApp() {
  const { user, isCheckingSession } = useAuth()

  if (isCheckingSession) {
    return <main className="grid min-h-screen place-items-center text-muted">Comprobando sesión…</main>
  }

  if (!user) {
    return <LoginPage />
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
      <Route index element={user.role === 'ADMIN' ? <HomePage /> : <TodayPage />} />
        <Route path="calendario" element={<CalendarPage />} />
        {/* Oculto en la v1: sin la ruta, /mi-desempeno cae en la redirección al inicio. */}
        {features.performance ? <Route path="mi-desempeno" element={<PerformancePage />} /> : null}
        <Route
          path="calendario/gestionar"
          element={
            <ProtectedRoute required="calendar">
              <CalendarManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="mi-ficha"
          element={
            <ProtectedRoute required="profile">
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="datos"
          element={
            <ProtectedRoute required="data">
              <DataManagementPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="alumnos"
          element={
            <ProtectedRoute required="data">
              <StudentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="gestion"
          element={
            <ProtectedRoute required="ADMIN">
              <StudentsPage management />
            </ProtectedRoute>
          }
        />

        <Route
          path="alumnos/:studentId"
          element={
            <ProtectedRoute required="data">
              <StudentFilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="gestion/alumnos/:studentId"
          element={
            <ProtectedRoute required="ADMIN">
              <StudentFilePage management />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  )
}

export default App
