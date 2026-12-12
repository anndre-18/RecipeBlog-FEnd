import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { IoMdHeartEmpty, IoMdHeart } from "react-icons/io";
import { BsThreeDotsVertical } from "react-icons/bs";
import { MdEdit, MdDelete } from "react-icons/md";
import { LuClock3 } from "react-icons/lu";
import { PiChefHat } from "react-icons/pi";
import RecipeDetails from "./RecipeDetails";
import ConfirmDialog from "./ConfirmDialog";
import api from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCookingTime } from "../utils/cookingTime";
import "./Recipeitem.css";
import recipeImage from "./image.png";

/** Returns true if recipe was created within the last 7 days */
const isNew = (createdAt) => {
  if (!createdAt) return false;
  return Date.now() - new Date(createdAt).getTime() < 7 * 24 * 60 * 60 * 1000;
};

const Recipeitem = ({ data, onRecipeDeleted }) => {
  const navigate = useNavigate();
  const { isAuthenticated, user, updateUser } = useAuth();
  const toast = useToast();

  const [likedItems, setLikedItems] = useState({});
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [removeConfirm, setRemoveConfirm] = useState({ open: false, item: null });
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, recipeId: null });

  const menuRef = useRef(null);

  // ── Close dropdown on outside click ───────────────────────────────
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    };
    if (openMenuId) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openMenuId]);

  // ── Load liked IDs ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchFavoriteIds = async () => {
      try {
        const response = await api.get("/api/users/me/favoriteIds");
        const map = {};
        response.data.forEach((id) => { map[id] = true; });
        setLikedItems(map);
      } catch (error) {
        console.error("Failed to fetch favorite IDs:", error);
      }
    };
    fetchFavoriteIds();
  }, [isAuthenticated]);

  // ── Favorite toggle ────────────────────────────────────────────────
  const handleLikeClick = async (item, e) => {
    e.stopPropagation();
    if (!isAuthenticated) { toast.info("Please login to save favorites."); return; }

    if (likedItems[item._id]) {
      setRemoveConfirm({ open: true, item });
      return;
    }

    setLikedItems((prev) => ({ ...prev, [item._id]: true }));
    try {
      const response = await api.post("/api/favorites/toggle", { recipeId: item._id });
      const updatedFavorites = response.data.favorites;
      updateUser({ ...JSON.parse(localStorage.getItem("user") || "{}"), favorites: updatedFavorites });
      window.dispatchEvent(new CustomEvent("favoritesUpdated", { detail: { favorites: updatedFavorites } }));
      toast.success("Added to favorites");
    } catch {
      setLikedItems((prev) => ({ ...prev, [item._id]: false }));
      toast.error("Failed to update favorites");
    }
  };

  const confirmRemoveFavorite = async () => {
    const item = removeConfirm.item;
    setRemoveConfirm({ open: false, item: null });
    setLikedItems((prev) => ({ ...prev, [item._id]: false }));
    try {
      const response = await api.post("/api/favorites/toggle", { recipeId: item._id });
      const updatedFavorites = response.data.favorites;
      updateUser({ ...JSON.parse(localStorage.getItem("user") || "{}"), favorites: updatedFavorites });
      window.dispatchEvent(new CustomEvent("favoritesUpdated", { detail: { favorites: updatedFavorites } }));
      toast.success("Removed from favorites");
    } catch {
      setLikedItems((prev) => ({ ...prev, [item._id]: true }));
      toast.error("Failed to update favorites");
    }
  };

  // ── Owner actions ──────────────────────────────────────────────────
  const handleEditRecipe = (e, recipeId) => {
    e.stopPropagation();
    setOpenMenuId(null);
    navigate(`/edit-recipe/${recipeId}`);
  };

  const handleDeleteClick = (e, recipeId) => {
    e.stopPropagation();
    setOpenMenuId(null);
    setDeleteConfirm({ open: true, recipeId });
  };

  const confirmDeleteRecipe = async () => {
    const recipeId = deleteConfirm.recipeId;
    setDeleteConfirm({ open: false, recipeId: null });
    try {
      await api.delete(`/api/recipes/${recipeId}`);
      toast.success("Recipe deleted successfully");
      if (onRecipeDeleted) onRecipeDeleted(recipeId);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete recipe");
    }
  };

  // ── Helpers ────────────────────────────────────────────────────────
  const getTimeLabel = (item) => {
    if (item.cookingTime) return formatCookingTime(item.cookingTime, item.timeRequired);
    return item.timeRequired || null;
  };

  const truncate = (text, max = 72) => {
    if (!text) return "";
    return text.length > max ? text.slice(0, max).trimEnd() + "…" : text;
  };

  // ── Render ─────────────────────────────────────────────────────────
  return (
    <>
      <section className="recipe-grid">
        {data.map((item) => {
          const isOwner = user && item.ownerId && item.ownerId === user.id;
          const liked = !!likedItems[item._id];
          const timeLabel = getTimeLabel(item);
          const showNew = isNew(item.createdAt);
          const description = truncate(item.description);

          return (
            <article
              key={item._id}
              className="recipe-card"
              onClick={() => setSelectedRecipe(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && setSelectedRecipe(item)}
            >
              {/* ── Image ── */}
              <div className="rc-image-wrap">
                <img
                  className="rc-image"
                  src={item.images?.[0] || item.image || recipeImage}
                  alt={item.recipeName || "Recipe"}
                />
              </div>

              {/* ── Body ── */}
              <div className="rc-body">

                {/* Row 1 — title + badge + menu */}
                <div className="rc-title-row">
                  <h3 className="rc-title">{item.recipeName || item.title}</h3>

                  <div className="rc-title-actions" onClick={(e) => e.stopPropagation()}>
                    {showNew && <span className="rc-new-badge">New</span>}

                    {/* Three-dots — owner only */}
                    {isOwner && (
                      <div
                        className="rc-menu-wrap"
                        ref={openMenuId === item._id ? menuRef : null}
                      >
                        <button
                          className="rc-icon-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(openMenuId === item._id ? null : item._id);
                          }}
                          aria-label="More options"
                        >
                          <BsThreeDotsVertical size={16} />
                        </button>

                        {openMenuId === item._id && (
                          <div className="rc-dropdown">
                            <button onClick={(e) => handleEditRecipe(e, item._id)}>
                              <MdEdit size={14} color="#15803d" /> Edit
                            </button>
                            <button
                              className="rc-delete-opt"
                              onClick={(e) => handleDeleteClick(e, item._id)}
                            >
                              <MdDelete size={14} color="#dc2626" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 2 — description */}
                {description && (
                  <p className="rc-description">{description}</p>
                )}

                {/* Row 3 — meta pills */}
                <div className="rc-pills">
                  {item.servings && (
                    <span className="rc-pill">
                      🍽 {item.servings} serving{item.servings !== 1 ? "s" : ""}
                    </span>
                  )}
                  {timeLabel && (
                    <span className="rc-pill">
                      <LuClock3 size={12} /> {timeLabel}
                    </span>
                  )}
                </div>

                {/* Row 4 — difficulty left, heart right */}
                <div className="rc-footer">
                  <span className="rc-difficulty">
                    <PiChefHat size={14} /> {item.ownerName || "Chef"}
                  </span>

                  <button
                    className={`rc-heart-btn ${liked ? "liked" : ""}`}
                    onClick={(e) => handleLikeClick(item, e)}
                    aria-label={liked ? "Remove from favorites" : "Add to favorites"}
                  >
                    {liked
                      ? <IoMdHeart size={18} />
                      : <IoMdHeartEmpty size={18} />
                    }
                  </button>
                </div>

              </div>
            </article>
          );
        })}

        {selectedRecipe && (
          <RecipeDetails
            recipe={selectedRecipe}
            onClose={() => setSelectedRecipe(null)}
          />
        )}
      </section>

      <ConfirmDialog
        isOpen={removeConfirm.open}
        title="Remove from Favorites?"
        message="Are you sure you want to remove this recipe from your favorites?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={confirmRemoveFavorite}
        onCancel={() => setRemoveConfirm({ open: false, item: null })}
      />

      <ConfirmDialog
        isOpen={deleteConfirm.open}
        title="Delete Recipe?"
        message="Are you sure you want to delete this recipe? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={confirmDeleteRecipe}
        onCancel={() => setDeleteConfirm({ open: false, recipeId: null })}
      />
    </>
  );
};

export default Recipeitem;
