import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { FaEnvelope, FaLock } from "react-icons/fa";
import api from "../utils/api";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { AuthLink } from "./AuthLayout";
import "./login-register.css";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login, isAuthenticated, loading: authLoading } = useAuth();

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/api/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });

      login(res.data.token, res.data.user);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome Back, Chef!"
      subtitle="Every trail leads to something tasty"
      footer={<AuthLink to="/register">New here? Create an account</AuthLink>}
    >
      <form onSubmit={handleSubmit} className="step-form">
        <div className="input-with-icon">
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FaEnvelope className="field-icon" />
        </div>

        <div className="input-with-icon">
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <FaLock className="field-icon" />
        </div>

        <Link to="/forgot-password" className="auth-inline-link">
          Forgot password?
        </Link>

        <button type="submit" disabled={loading} className="primary-btn">
          {loading ? (
            <><span className="spinner" aria-hidden="true" /> Logging in...</>
          ) : (
            "Login"
          )}
        </button>
      </form>

      {error && <div className="login-error auth-page-error">{error}</div>}
    </AuthLayout>
  );
};

export default Login;
