import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router";
import { IoMdHeart, IoMdHeartEmpty } from "react-icons/io";
import { IoShareSocialOutline, IoArrowBack } from "react-icons/io5";
import { LuClock3, LuUsers } from "react-icons/lu";
import { PiChefHat } from "react-icons/pi";
import { MdOutlineCalendarToday } from "react-icons/md";
import api from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCookingTime } from "../utils/cookingTime";
import "./RecipeDetailsPage.css";

/* ─── Ingredient checkbox item ─────────────────────────────────────── */
const IngredientItem = ({ text }) => {
  const [checked, setChecked] = useState(false);
  return (
    <label className={`rdp-ingredient-row ${checked ? "checked" : ""}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() => setChecked((v) => !v)}
        className="rdp-ingredient-check"
      />
      <span className="rdp-ingredient-text">{text}</span>
    </label>
  );
};

/* ─── Main component ───────────────────────────────────────────────── */
const RecipeDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, updateUser } = useAuth();
  const toast = useToast();

  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isFavorited, setIsFavorited] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);

  /* fetch recipe */
  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        const res = await api.get(`/api/recipes/${id}`);
        setRecipe(res.data);
      } catch (err) {
        console.error(err);
        setError("Recipe not found.");
      } finally {
        setLoading(false);
      }
    };
    fetchRecipe();
  }, [id]);

  /* fetch favorite status */
  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchFavoriteIds = async () => {
      try {
        const res = await api.get("/api/users/me/favoriteIds");
        setIsFavorited(res.data.includes(id));
      } catch (err) {
        console.error("Failed to fetch favorite status:", err);
      }
    };
    fetchFavoriteIds();
  }, [id, isAuthenticated]);

  const galleryImages = useMemo(() => {
    if (!recipe) return [];
    if (Array.isArray(recipe.images) && recipe.images.length > 0) return recipe.images;
    return recipe.image ? [recipe.image] : [];
  }, [recipe]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) { toast.info("Please login to save favorites."); return; }
    const prev = isFavorited;
    setIsFavorited(!prev);
    setFavoriteLoading(true);
    try {
      const res = await api.post("/api/favorites/toggle", { recipeId: id });
      const updatedFavorites = res.data.favorites;
      updateUser({ ...JSON.parse(localStorage.getItem("user") || "{}"), favorites: updatedFavorites });
      window.dispatchEvent(new CustomEvent("favoritesUpdated", { detail: { favorites: updatedFavorites } }));
      toast.success(prev ? "Removed from favorites" : "Added to favorites");
    } catch {
      setIsFavorited(prev);
      toast.error("Failed to update favorites");
    } finally {
      setFavoriteLoading(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: recipe?.recipeName, url }); } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  const formatDate = (value) => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null
      : d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  };

  /* ── Loading state ── */
  if (loading) {
    return (
      <div className="rdp-loading">
        <div className="rdp-spinner" />
        <p>Loading recipe…</p>
      </div>
    );
  }

  /* ── Error state ── */
  if (error || !recipe) {
    return (
      <div className="rdp-error">
        <p>{error || "Recipe not found."}</p>
        <button onClick={() => navigate(-1)}>Go Back</button>
      </div>
    );
  }

  /* ── Derived display values — only from real schema fields ── */
  const title        = recipe.recipeName || "Untitled Recipe";
  const description  = recipe.description || null;
  const timeLabel    = formatCookingTime(recipe.cookingTime, recipe.timeRequired);
  const servings     = recipe.servings || null;
  const ownerName    = recipe.ownerName || null;
  const datePosted   = formatDate(recipe.createdAt);
  const ingredients  = (recipe.ingredients || "").split("\n").map(l => l.trim()).filter(Boolean);
  const instructions = (recipe.instructions || "").split("\n").map(l => l.trim()).filter(Boolean);
  const activeImage  = galleryImages[activeImageIndex];

  return (
    <div className="rdp-page">

      {/* ── Back ── */}
      <button className="rdp-back" onClick={() => navigate(-1)} aria-label="Go back">
        <IoArrowBack size={18} /> Back
      </button>

      <div className="rdp-layout">

        {/* ══════════════════════════════════════════════════
            LEFT — sticky gallery + actions
        ══════════════════════════════════════════════════ */}
        <div className="rdp-gallery-col">

          {/* Main image */}
          {activeImage ? (
            <div className="rdp-main-image">
              <img src={activeImage} alt={title} />
              {galleryImages.length > 1 && (
                <>
                  <button className="rdp-nav prev" onClick={() => setActiveImageIndex(i => (i - 1 + galleryImages.length) % galleryImages.length)}>‹</button>
                  <button className="rdp-nav next" onClick={() => setActiveImageIndex(i => (i + 1) % galleryImages.length)}>›</button>
                </>
              )}
            </div>
          ) : (
            <div className="rdp-no-image">No image available</div>
          )}

          {/* Thumbnails */}
          {galleryImages.length > 1 && (
            <div className="rdp-thumbs">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  className={`rdp-thumb ${idx === activeImageIndex ? "active" : ""}`}
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View image ${idx + 1}`}
                >
                  <img src={img} alt={`${title} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          {/* Action buttons */}
          <div className="rdp-actions">
            <button
              className={`rdp-fav-btn ${isFavorited ? "active" : ""}`}
              onClick={handleToggleFavorite}
              disabled={favoriteLoading}
              aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
            >
              {isFavorited ? <IoMdHeart size={19} /> : <IoMdHeartEmpty size={19} />}
              {isFavorited ? "Saved" : "Save Recipe"}
            </button>

            <button className="rdp-share-btn" onClick={handleShare} aria-label="Share recipe">
              <IoShareSocialOutline size={19} />
              Share
            </button>
          </div>

          {/* Author card — only shown on desktop in the left column */}
          {ownerName && (
            <div className="rdp-author-card">
              <div className="rdp-author-avatar">
                {ownerName.charAt(0).toUpperCase()}
              </div>
              <div className="rdp-author-info">
                <span className="rdp-author-label">Recipe by</span>
                <span className="rdp-author-name">{ownerName}</span>
              </div>
            </div>
          )}

        </div>

        {/* ══════════════════════════════════════════════════
            RIGHT — all recipe information
        ══════════════════════════════════════════════════ */}
        <div className="rdp-content-col">

          {/* ── 1. Header ── */}
          <div className="rdp-header-section">
            <h1 className="rdp-title">{title}</h1>
            {description && <p className="rdp-description">{description}</p>}
          </div>

          {/* ── 2. Quick-info stat cards ── */}
          <div className="rdp-stats-row">
            {timeLabel && timeLabel !== "N/A" && (
              <div className="rdp-stat-card">
                <LuClock3 size={22} className="rdp-stat-icon" />
                <span className="rdp-stat-value">{timeLabel}</span>
                <span className="rdp-stat-label">Cook Time</span>
              </div>
            )}
            {servings && (
              <div className="rdp-stat-card">
                <LuUsers size={22} className="rdp-stat-icon" />
                <span className="rdp-stat-value">{servings}</span>
                <span className="rdp-stat-label">{servings === 1 ? "Serving" : "Servings"}</span>
              </div>
            )}
            {ownerName && (
              <div className="rdp-stat-card">
                <PiChefHat size={22} className="rdp-stat-icon" />
                <span className="rdp-stat-value rdp-stat-name">{ownerName}</span>
                <span className="rdp-stat-label">Chef</span>
              </div>
            )}
            {datePosted && (
              <div className="rdp-stat-card">
                <MdOutlineCalendarToday size={22} className="rdp-stat-icon" />
                <span className="rdp-stat-value rdp-stat-name">{datePosted}</span>
                <span className="rdp-stat-label">Posted</span>
              </div>
            )}
          </div>

          {/* ── 3. Ingredients ── */}
          {ingredients.length > 0 && (
            <div className="rdp-section">
              <div className="rdp-section-header">
                <h2>Ingredients</h2>
                {servings && (
                  <span className="rdp-section-badge">
                    {servings} {servings === 1 ? "serving" : "servings"}
                  </span>
                )}
              </div>
              <div className="rdp-ingredients-grid">
                {ingredients.map((line, i) => (
                  <IngredientItem key={i} text={line} />
                ))}
              </div>
            </div>
          )}

          {/* ── 4. Instructions ── */}
          <div className="rdp-section">
            <div className="rdp-section-header">
              <h2>Instructions</h2>
            </div>
            {instructions.length > 0 ? (
              <div className="rdp-steps">
                {instructions.map((step, i) => (
                  <div key={i} className="rdp-step">
                    <div className="rdp-step-num">{i + 1}</div>
                    <div className="rdp-step-body">
                      <p>{step}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rdp-fallback">Instructions not available for this recipe.</p>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default RecipeDetailsPage;
