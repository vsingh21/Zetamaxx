import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { type ReactNode } from "react";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="spinner" role="status" aria-label="Loading" />
      </div>
    );
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
}
