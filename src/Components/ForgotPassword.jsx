import React, { useState } from "react";
import { useNavigate } from "react-router";
import { FaEnvelope } from "react-icons/fa";
import api from "../utils/api";
import AuthLayout, { AuthLink } from "./AuthLayout";
import "./login-register.css";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/api/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });

      // Backend returns resetToken directly — navigate straight to reset page
      navigate("/reset-password", {
        state: { resetToken: res.data.resetToken, email: email.trim().toLowerCase() },
      });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to process request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Enter your email to reset your password"
      footer={<AuthLink to="/login">Back to login</AuthLink>}
    >
      <form onSubmit={handleSubmit} className="step-form">
        <div className="input-with-icon">
          <input
            type="email"
            placeholder="Registered email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FaEnvelope className="field-icon" />
        </div>

        <button type="submit" disabled={loading} className="primary-btn">
          {loading ? (
            <><span className="spinner" aria-hidden="true" /> Processing...</>
          ) : (
            "Continue"
          )}
        </button>
      </form>

      {error && <div className="login-error auth-page-error">{error}</div>}
    </AuthLayout>
  );
};

export default ForgotPassword;
