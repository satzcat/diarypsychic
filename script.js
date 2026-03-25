const timeSlider = document.getElementById("timeSlider");
const selectedTime = document.getElementById("selectedTime");

const navButtons = document.querySelectorAll(".nav-btn");
const timelinePage = document.getElementById("timelinePage");
const postPage = document.getElementById("postPage");
const profilePage = document.getElementById("profilePage");
const timelineSection = document.getElementById("timelineSection");

// タイムライン
const timelineFeed = document.getElementById("timelineFeed");
const userSearchInput = document.getElementById("userSearchInput");

// 投稿
const postText = document.getElementById("postText");
const charCount = document.getElementById("charCount");
const postImageInput = document.getElementById("postImageInput");
const postImagePreview = document.getElementById("postImagePreview");
const submitPostBtn = document.getElementById("submitPostBtn");

// プロフィール表示
const profileAvatar = document.getElementById("profileAvatar");
const profileNickname = document.getElementById("profileNickname");
const profileUserId = document.getElementById("profileUserId");
const profileOccupation = document.getElementById("profileOccupation");
const profileFavorite = document.getElementById("profileFavorite");
const myPostsList = document.getElementById("myPostsList");

// モーダル
const editProfileBtn = document.getElementById("editProfileBtn");
const profileModal = document.getElementById("profileModal");
const closeProfileModalBtn = document.getElementById("closeProfileModalBtn");
const saveProfileBtn = document.getElementById("saveProfileBtn");

// 入力欄
const avatarInput = document.getElementById("avatarInput");
const avatarFileInput = document.getElementById("avatarFileInput");
const avatarPreview = document.getElementById("avatarPreview");
const nicknameInput = document.getElementById("nicknameInput");
const userIdInput = document.getElementById("userIdInput");
const occupationInput = document.getElementById("occupationInput");
const favoriteCategoryInput = document.getElementById("favoriteCategoryInput");
const favoriteContentInput = document.getElementById("favoriteContentInput");

let avatarImageData = null;
let postImagesData = [];
let relativeTimeTimer = null;

const defaultProfile = {
  avatar: "S",
  avatarImage: null,
  nickname: "さつき",
  userId: "user0001",
  occupation: "学生",
  favoriteCategory: "ゲーム",
  favoriteContent: "マインクラフト"
};

const TIMELINE_LIMIT_MINUTES = 25 * 60;

// =========================
// 時間スライダー
// =========================
function convertValueToTime(value) {
  const v = Number(value);

  if (v <= 12) {
    return { minutes: v * 5 };
  }

  return { hours: v - 12 };
}

function formatTime(time) {
  if ("minutes" in time) {
    if (time.minutes === 0) return "いま";
    if (time.minutes === 60) return "1時間前";
    return `${time.minutes}分前`;
  }

  return `${time.hours}時間前`;
}

function timeToMinutes(time) {
  if ("minutes" in time) return time.minutes;
  return time.hours * 60;
}

function getMinutesAgoFromCreatedAt(createdAt) {
  if (!createdAt) return 0;

  const createdTime = new Date(createdAt).getTime();
  const nowTime = Date.now();

  if (Number.isNaN(createdTime)) return 0;

  const diffMs = Math.max(0, nowTime - createdTime);
  return Math.floor(diffMs / (1000 * 60));
}

function formatMinutesAgo(totalMinutes) {
  if (totalMinutes <= 0) return "いま";

  if (totalMinutes < 60) {
    return `${totalMinutes}分前`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours < 24) {
    if (minutes === 0) return `${hours}時間前`;
    return `${hours}時間${minutes}分前`;
  }

  const days = Math.floor(hours / 24);
  const remainHours = hours % 24;

  if (remainHours === 0) return `${days}日前`;
  return `${days}日${remainHours}時間前`;
}

if (timeSlider && selectedTime) {
  timeSlider.addEventListener("input", (e) => {
    const time = convertValueToTime(e.target.value);
    selectedTime.textContent = formatTime(time);
    renderTimeline();
  });

  selectedTime.textContent = formatTime(convertValueToTime(timeSlider.value));
}

// =========================
// タブ切り替え
// =========================
function showPage(pageName) {
  if (timelinePage) timelinePage.classList.remove("active");
  if (postPage) postPage.classList.remove("active");
  if (profilePage) profilePage.classList.remove("active");

  navButtons.forEach((btn) => btn.classList.remove("active"));

  if (pageName === "timeline") {
    if (timelinePage) timelinePage.classList.add("active");
    if (timelineSection) timelineSection.style.display = "block";
  }

  if (pageName === "post") {
    if (postPage) postPage.classList.add("active");
    if (timelineSection) timelineSection.style.display = "none";
  }

  if (pageName === "profile") {
    if (profilePage) profilePage.classList.add("active");
    if (timelineSection) timelineSection.style.display = "none";
  }

  const activeButton = document.querySelector(`.nav-btn[data-page="${pageName}"]`);
  if (activeButton) activeButton.classList.add("active");
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// =========================
// プロフィール
// =========================
function sanitizeUserId(value) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 20);
}

function getSavedProfile() {
  try {
    const saved = localStorage.getItem("profileData");
    const profile = saved ? JSON.parse(saved) : defaultProfile;

    return {
      ...defaultProfile,
      ...profile,
      userId: sanitizeUserId(profile.userId || defaultProfile.userId) || "user0001"
    };
  } catch (error) {
    console.error("プロフィールの読み込みに失敗しました:", error);
    return defaultProfile;
  }
}

function applyProfile(profile) {
  if (profileAvatar) {
    profileAvatar.innerHTML = "";

    if (profile.avatarImage) {
      const img = document.createElement("img");
      img.src = profile.avatarImage;
      img.alt = "プロフィール画像";
      profileAvatar.appendChild(img);
    } else {
      profileAvatar.textContent = profile.avatar || "🙂";
    }
  }

  if (profileNickname) {
    profileNickname.textContent = profile.nickname || "ななし";
  }

  if (profileUserId) {
    profileUserId.textContent = `@${profile.userId || "user0001"}`;
  }

  if (profileOccupation) {
    profileOccupation.textContent = profile.occupation || "ひみつ";
  }

  if (profileFavorite) {
    const category = profile.favoriteCategory || "〇〇";
    const content = profile.favoriteContent || "〇〇";
    profileFavorite.textContent = `好きな${category}は ${content}`;
  }
}

function resetPreview(profile) {
  if (!avatarPreview) return;

  if (profile.avatarImage) {
    avatarPreview.src = profile.avatarImage;
    avatarPreview.style.display = "block";
  } else {
    avatarPreview.removeAttribute("src");
    avatarPreview.style.display = "none";
  }
}

function openProfileModal() {
  const currentProfile = getSavedProfile();

  avatarImageData = currentProfile.avatarImage || null;

  if (avatarInput) avatarInput.value = currentProfile.avatar || "";
  if (nicknameInput) nicknameInput.value = currentProfile.nickname || "";
  if (userIdInput) userIdInput.value = currentProfile.userId || "";
  if (occupationInput) occupationInput.value = currentProfile.occupation || "";
  if (favoriteCategoryInput) favoriteCategoryInput.value = currentProfile.favoriteCategory || "";
  if (favoriteContentInput) favoriteContentInput.value = currentProfile.favoriteContent || "";
  if (avatarFileInput) avatarFileInput.value = "";

  resetPreview(currentProfile);

  if (profileModal) profileModal.classList.remove("hidden");
}

function closeProfileModal() {
  if (profileModal) profileModal.classList.add("hidden");
}

function saveProfile() {
  const existingProfile = getSavedProfile();
  const sanitizedId = sanitizeUserId(userIdInput?.value || "") || existingProfile.userId || "user0001";

  const newProfile = {
    avatar: avatarInput?.value.trim() || "🙂",
    avatarImage: avatarImageData || existingProfile.avatarImage || null,
    nickname: nicknameInput?.value.trim() || "ななし",
    userId: sanitizedId,
    occupation: occupationInput?.value.trim() || "ひみつ",
    favoriteCategory: favoriteCategoryInput?.value.trim() || "〇〇",
    favoriteContent: favoriteContentInput?.value.trim() || "〇〇"
  };

  try {
    localStorage.setItem("profileData", JSON.stringify(newProfile));
  } catch (error) {
    alert("プロフィールの保存に失敗しました。");
    return;
  }

  applyProfile(newProfile);
  renderTimeline();
  renderMyPosts();
  closeProfileModal();
}

// =========================
// 画像共通
// =========================
function resizeSquareImage(file, callback, size = 600, quality = 0.85) {
  const reader = new FileReader();
  const img = new Image();

  reader.onload = (e) => {
    img.src = e.target.result;
  };

  img.onload = () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    canvas.width = size;
    canvas.height = size;

    const sourceWidth = img.width;
    const sourceHeight = img.height;
    const sourceSize = Math.min(sourceWidth, sourceHeight);
    const sx = (sourceWidth - sourceSize) / 2;
    const sy = (sourceHeight - sourceSize) / 2;

    ctx.drawImage(
      img,
      sx,
      sy,
      sourceSize,
      sourceSize,
      0,
      0,
      size,
      size
    );

    callback(canvas.toDataURL("image/jpeg", quality));
  };

  img.onerror = () => {
    alert("画像の読み込みに失敗しました。");
  };

  reader.readAsDataURL(file);
}

// =========================
// アイコン画像アップロード
// =========================
if (avatarFileInput) {
  avatarFileInput.addEventListener("change", () => {
    const file = avatarFileInput.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("画像ファイルを選んでください。");
      return;
    }

    resizeSquareImage(file, (dataUrl) => {
      avatarImageData = dataUrl;

      if (avatarPreview) {
        avatarPreview.src = dataUrl;
        avatarPreview.style.display = "block";
      }
    }, 200, 0.8);
  });
}

// =========================
// 投稿
// =========================
function normalizeLegacyPosts(posts) {
  const now = Date.now();

  return posts.map((post) => {
    if (post.createdAt && post.userId) return post;

    const legacyMinutes = typeof post.minutesAgo === "number" ? post.minutesAgo : 0;
    const createdAt = post.createdAt || new Date(now - legacyMinutes * 60 * 1000).toISOString();

    return {
      ...post,
      createdAt,
      userId: sanitizeUserId(post.userId || defaultProfile.userId) || "user0001"
    };
  });
}

function getSavedPosts() {
  try {
    const saved = localStorage.getItem("postsData");
    const parsed = saved ? JSON.parse(saved) : [];
    return normalizeLegacyPosts(parsed);
  } catch (error) {
    console.error("投稿の読み込みに失敗しました:", error);
    return [];
  }
}

function savePosts(posts) {
  localStorage.setItem("postsData", JSON.stringify(posts));
}

function renderPostImagePreview() {
  if (!postImagePreview) return;

  postImagePreview.innerHTML = "";

  postImagesData.forEach((imageSrc, index) => {
    const item = document.createElement("div");
    item.className = "image-preview-item";

    const img = document.createElement("img");
    img.src = imageSrc;
    img.alt = `選択画像 ${index + 1}`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "preview-remove-btn";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      postImagesData.splice(index, 1);
      renderPostImagePreview();
    });

    item.appendChild(img);
    item.appendChild(removeBtn);
    postImagePreview.appendChild(item);
  });
}

if (postText && charCount) {
  postText.addEventListener("input", () => {
    if (postText.value.length > 140) {
      postText.value = postText.value.slice(0, 140);
    }
    charCount.textContent = `${postText.value.length} / 140`;
  });
}

if (postImageInput) {
  postImageInput.addEventListener("change", async () => {
    const files = Array.from(postImageInput.files || []);

    if (postImagesData.length + files.length > 4) {
      alert("画像は4枚までです。");
      postImageInput.value = "";
      return;
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;

      await new Promise((resolve) => {
        resizeSquareImage(file, (dataUrl) => {
          postImagesData.push(dataUrl);
          resolve();
        }, 800, 0.82);
      });
    }

    postImageInput.value = "";
    renderPostImagePreview();
  });
}

function createPostCard(post, showNickname = true) {
  const card = document.createElement("div");
  card.className = "post-card";

  const meta = document.createElement("div");
  meta.className = "post-meta";

  const userBlock = document.createElement("div");
  userBlock.className = "post-user-block";

  const user = document.createElement("span");
  user.className = "post-user";
  user.textContent = showNickname ? (post.nickname || "ななし") : "わたし";

  const userId = document.createElement("span");
  userId.className = "post-user-id";
  userId.textContent = `@${post.userId || "user0001"}`;

  const time = document.createElement("span");
  time.className = "post-time";
  time.textContent = formatMinutesAgo(getMinutesAgoFromCreatedAt(post.createdAt));

  userBlock.appendChild(user);
  userBlock.appendChild(userId);
  meta.appendChild(userBlock);
  meta.appendChild(time);
  card.appendChild(meta);

  const text = document.createElement("p");
  text.textContent = post.text || "";
  card.appendChild(text);

  if (post.images && post.images.length > 0) {
    const imagesWrap = document.createElement("div");
    imagesWrap.className = "post-images";

    post.images.forEach((src, index) => {
      const img = document.createElement("img");
      img.src = src;
      img.alt = `投稿画像 ${index + 1}`;
      imagesWrap.appendChild(img);
    });

    card.appendChild(imagesWrap);
  }

  return card;
}

function renderTimeline() {
  if (!timelineFeed) return;

  const posts = getSavedPosts();
  const selectedMinutes = timeToMinutes(convertValueToTime(timeSlider?.value || 0));
  const searchValue = sanitizeUserId(userSearchInput?.value || "");

  timelineFeed.innerHTML = "";

  const filteredPosts = posts
    .filter((post) => {
      const minutesAgo = getMinutesAgoFromCreatedAt(post.createdAt);
      const withinSelectedTime = minutesAgo <= selectedMinutes;
      const withinTimelineLimit = minutesAgo <= TIMELINE_LIMIT_MINUTES;
      const matchesSearch = !searchValue || (post.userId || "").includes(searchValue);

      return withinSelectedTime && withinTimelineLimit && matchesSearch;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (filteredPosts.length === 0) {
    timelineFeed.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔭</div>
        <h2>この条件の投稿はまだないみたい</h2>
        <p>時間や検索条件を変えてみよう</p>
      </div>
    `;
    return;
  }

  filteredPosts.forEach((post) => {
    timelineFeed.appendChild(createPostCard(post, true));
  });
}

function renderMyPosts() {
  if (!myPostsList) return;

  const profile = getSavedProfile();
  const posts = getSavedPosts()
    .filter((post) => (post.userId || "") === (profile.userId || ""))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  myPostsList.innerHTML = "";

  if (posts.length === 0) {
    myPostsList.innerHTML = `
      <div class="post-card">
        <p>まだ投稿がありません。</p>
      </div>
    `;
    return;
  }

  posts.forEach((post) => {
    myPostsList.appendChild(createPostCard(post, false));
  });
}

function submitPost() {
  const text = postText?.value.trim() || "";

  if (!text) {
    alert("本文を入力してください。");
    return;
  }

  if (text.length > 140) {
    alert("140字以内で入力してください。");
    return;
  }

  if (postImagesData.length > 4) {
    alert("画像は4枚までです。");
    return;
  }

  const profile = getSavedProfile();
  const posts = getSavedPosts();

  const newPost = {
    id: Date.now(),
    nickname: profile.nickname || "ななし",
    userId: profile.userId || "user0001",
    text,
    images: [...postImagesData],
    createdAt: new Date().toISOString()
  };

  posts.unshift(newPost);

  try {
    savePosts(posts);
  } catch (error) {
    alert("投稿の保存に失敗しました。画像が大きすぎるかもしれません。");
    return;
  }

  if (postText) {
    postText.value = "";
  }
  if (charCount) {
    charCount.textContent = "0 / 140";
  }

  postImagesData = [];
  renderPostImagePreview();

  if (postImageInput) {
    postImageInput.value = "";
  }

  renderTimeline();
  renderMyPosts();
  showPage("timeline");
}

if (submitPostBtn) {
  submitPostBtn.addEventListener("click", submitPost);
}

if (userSearchInput) {
  userSearchInput.addEventListener("input", () => {
    renderTimeline();
  });
}

// =========================
// 相対時間の自動更新
// =========================
function startRelativeTimeAutoRefresh() {
  if (relativeTimeTimer) {
    clearInterval(relativeTimeTimer);
  }

  relativeTimeTimer = setInterval(() => {
    renderTimeline();
    renderMyPosts();
  }, 60 * 1000);
}

// =========================
// イベント登録
// =========================
if (editProfileBtn) {
  editProfileBtn.addEventListener("click", openProfileModal);
}

if (closeProfileModalBtn) {
  closeProfileModalBtn.addEventListener("click", closeProfileModal);
}

if (saveProfileBtn) {
  saveProfileBtn.addEventListener("click", saveProfile);
}

if (profileModal) {
  profileModal.addEventListener("click", (e) => {
    if (e.target === profileModal) {
      closeProfileModal();
    }
  });
}

[
  avatarInput,
  nicknameInput,
  userIdInput,
  occupationInput,
  favoriteCategoryInput,
  favoriteContentInput
]
  .filter(Boolean)
  .forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        saveProfile();
      }
    });
  });

// =========================
// 初期表示
// =========================
applyProfile(getSavedProfile());
renderTimeline();
renderMyPosts();
showPage("timeline");
startRelativeTimeAutoRefresh();