import { auth, db, storage } from "./firebase-config.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";

const TIMELINE_LIMIT_MINUTES = 25 * 60;

// 共通UI
const navButtons = document.querySelectorAll(".nav-btn");
const timelinePage = document.getElementById("timelinePage");
const postPage = document.getElementById("postPage");
const profilePage = document.getElementById("profilePage");
const timelineSection = document.getElementById("timelineSection");

// タイムライン
const timeSlider = document.getElementById("timeSlider");
const selectedTime = document.getElementById("selectedTime");
const timelineFeed = document.getElementById("timelineFeed");
const userSearchInput = document.getElementById("userSearchInput");

// 投稿
const postText = document.getElementById("postText");
const charCount = document.getElementById("charCount");
const postImageInput = document.getElementById("postImageInput");
const postImagePreview = document.getElementById("postImagePreview");
const submitPostBtn = document.getElementById("submitPostBtn");

// 認証
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const signupBtn = document.getElementById("signupBtn");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const authStatus = document.getElementById("authStatus");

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

let currentUser = null;
let currentProfile = null;
let postImageFiles = [];
let allPosts = [];
let relativeTimeTimer = null;
let profileAvatarFile = null;

const defaultProfile = {
  avatarText: "S",
  avatarUrl: "",
  nickname: "ななし",
  userId: "user0001",
  occupation: "ひみつ",
  favoriteCategory: "ゲーム",
  favoriteContent: "〇〇"
};

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function sanitizeUserId(value) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 20);
}

function showAlert(message) {
  alert(message);
}

// -------------------------
// タブ
// -------------------------
function showPage(pageName) {
  timelinePage?.classList.remove("active");
  postPage?.classList.remove("active");
  profilePage?.classList.remove("active");

  navButtons.forEach((btn) => btn.classList.remove("active"));

  if (pageName === "timeline") {
    timelinePage?.classList.add("active");
    if (timelineSection) timelineSection.style.display = "block";
  }

  if (pageName === "post") {
    postPage?.classList.add("active");
    if (timelineSection) timelineSection.style.display = "none";
  }

  if (pageName === "profile") {
    profilePage?.classList.add("active");
    if (timelineSection) timelineSection.style.display = "none";
  }

  document
    .querySelector(`.nav-btn[data-page="${pageName}"]`)
    ?.classList.add("active");
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// -------------------------
// 時間
// -------------------------
function convertValueToTime(value) {
  const v = Number(value);
  if (v <= 12) return { minutes: v * 5 };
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

  let createdMs = 0;

  if (typeof createdAt?.toDate === "function") {
    createdMs = createdAt.toDate().getTime();
  } else {
    createdMs = new Date(createdAt).getTime();
  }

  if (Number.isNaN(createdMs)) return 0;

  const diffMs = Math.max(0, Date.now() - createdMs);
  return Math.floor(diffMs / (1000 * 60));
}

function formatMinutesAgo(totalMinutes) {
  if (totalMinutes <= 0) return "いま";
  if (totalMinutes < 60) return `${totalMinutes}分前`;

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
  timeSlider.addEventListener("input", () => {
    selectedTime.textContent = formatTime(convertValueToTime(timeSlider.value));
    renderTimeline();
  });

  selectedTime.textContent = formatTime(convertValueToTime(timeSlider.value));
}

// -------------------------
// 認証
// -------------------------
function updateAuthStatus(user) {
  if (!authStatus) return;
  authStatus.textContent = user ? `ログイン中: ${user.email}` : "未ログイン";
}

signupBtn?.addEventListener("click", async () => {
  try {
    const email = authEmail.value.trim();
    const password = authPassword.value.trim();

    if (!email || !password) {
      showAlert("メールアドレスとパスワードを入力してください。");
      return;
    }

    await createUserWithEmailAndPassword(auth, email, password);
    showAlert("登録できました。");
  } catch (error) {
    showAlert(error.message);
  }
});

loginBtn?.addEventListener("click", async () => {
  try {
    const email = authEmail.value.trim();
    const password = authPassword.value.trim();

    if (!email || !password) {
      showAlert("メールアドレスとパスワードを入力してください。");
      return;
    }

    await signInWithEmailAndPassword(auth, email, password);
    showAlert("ログインできました。");
  } catch (error) {
    showAlert(error.message);
  }
});

logoutBtn?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showAlert("ログアウトしました。");
  } catch (error) {
    showAlert(error.message);
  }
});

// -------------------------
// 画像処理
// -------------------------
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resizeSquareFile(file, size = 800, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const img = new Image();

    reader.onload = (e) => {
      img.src = e.target.result;
    };

    reader.onerror = reject;
    img.onerror = reject;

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

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("画像の変換に失敗しました。"));
            return;
          }

          const resizedFile = new File(
            [blob],
            file.name.replace(/\.[^.]+$/, "") + ".jpg",
            { type: "image/jpeg" }
          );

          resolve(resizedFile);
        },
        "image/jpeg",
        quality
      );
    };

    reader.readAsDataURL(file);
  });
}

async function uploadFileToStorage(file, path) {
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

// -------------------------
// プロフィール
// -------------------------
async function fetchProfile(uid) {
  const profileRef = doc(db, "users", uid);
  const snap = await getDoc(profileRef);

  if (!snap.exists()) {
    const starter = { ...defaultProfile, createdAt: new Date().toISOString() };
    await setDoc(profileRef, starter);
    return starter;
  }

  return {
    ...defaultProfile,
    ...snap.data()
  };
}

function applyProfile(profile) {
  if (!profile) profile = defaultProfile;

  if (profileAvatar) {
    profileAvatar.innerHTML = "";

    if (profile.avatarUrl) {
      const img = document.createElement("img");
      img.src = profile.avatarUrl;
      img.alt = "プロフィール画像";
      profileAvatar.appendChild(img);
    } else {
      profileAvatar.textContent = profile.avatarText || "🙂";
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

function resetAvatarPreview(profile) {
  if (!avatarPreview) return;

  if (profile?.avatarUrl) {
    avatarPreview.src = profile.avatarUrl;
    avatarPreview.style.display = "block";
  } else {
    avatarPreview.removeAttribute("src");
    avatarPreview.style.display = "none";
  }
}

function openProfileModal() {
  if (!currentProfile) return;

  profileAvatarFile = null;

  if (avatarInput) avatarInput.value = currentProfile.avatarText || "";
  if (nicknameInput) nicknameInput.value = currentProfile.nickname || "";
  if (userIdInput) userIdInput.value = currentProfile.userId || "";
  if (occupationInput) occupationInput.value = currentProfile.occupation || "";
  if (favoriteCategoryInput) favoriteCategoryInput.value = currentProfile.favoriteCategory || "";
  if (favoriteContentInput) favoriteContentInput.value = currentProfile.favoriteContent || "";
  if (avatarFileInput) avatarFileInput.value = "";

  resetAvatarPreview(currentProfile);
  profileModal?.classList.remove("hidden");
}

function closeProfileModal() {
  profileModal?.classList.add("hidden");
}

editProfileBtn?.addEventListener("click", openProfileModal);
closeProfileModalBtn?.addEventListener("click", closeProfileModal);

profileModal?.addEventListener("click", (e) => {
  if (e.target === profileModal) closeProfileModal();
});

avatarFileInput?.addEventListener("change", async () => {
  const file = avatarFileInput.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showAlert("画像ファイルを選んでください。");
    return;
  }

  try {
    const resized = await resizeSquareFile(file, 300, 0.8);
    profileAvatarFile = resized;

    const previewDataUrl = await fileToDataUrl(resized);
    avatarPreview.src = previewDataUrl;
    avatarPreview.style.display = "block";
  } catch (error) {
    showAlert("プロフィール画像の読み込みに失敗しました。");
  }
});

saveProfileBtn?.addEventListener("click", async () => {
  if (!currentUser) {
    showAlert("ログインしてください。");
    return;
  }

  try {
    const userId = sanitizeUserId(userIdInput?.value || "") || currentProfile?.userId || "user0001";

    let avatarUrl = currentProfile?.avatarUrl || "";

    if (profileAvatarFile) {
      avatarUrl = await uploadFileToStorage(
        profileAvatarFile,
        `avatars/${currentUser.uid}/avatar-${Date.now()}.jpg`
      );
    }

    const newProfile = {
      avatarText: avatarInput?.value.trim() || "🙂",
      avatarUrl,
      nickname: nicknameInput?.value.trim() || "ななし",
      userId,
      occupation: occupationInput?.value.trim() || "ひみつ",
      favoriteCategory: favoriteCategoryInput?.value.trim() || "ゲーム",
      favoriteContent: favoriteContentInput?.value.trim() || "〇〇",
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, "users", currentUser.uid), newProfile, { merge: true });

    currentProfile = {
      ...currentProfile,
      ...newProfile
    };

    applyProfile(currentProfile);
    renderMyPosts();
    closeProfileModal();
    showAlert("プロフィールを保存しました。");
  } catch (error) {
    console.error(error);
    showAlert("プロフィールの保存に失敗しました。");
  }
});

// -------------------------
// 投稿
// -------------------------
function renderPostImagePreview() {
  if (!postImagePreview) return;

  postImagePreview.innerHTML = "";

  postImageFiles.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "image-preview-item";

    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.alt = `選択画像 ${index + 1}`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "preview-remove-btn";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      postImageFiles.splice(index, 1);
      renderPostImagePreview();
    });

    item.appendChild(img);
    item.appendChild(removeBtn);
    postImagePreview.appendChild(item);
  });
}

postText?.addEventListener("input", () => {
  if (postText.value.length > 140) {
    postText.value = postText.value.slice(0, 140);
  }
  if (charCount) {
    charCount.textContent = `${postText.value.length} / 140`;
  }
});

postImageInput?.addEventListener("change", async () => {
  const files = Array.from(postImageInput.files || []);

  if (postImageFiles.length + files.length > 4) {
    showAlert("画像は4枚までです。");
    postImageInput.value = "";
    return;
  }

  try {
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const resized = await resizeSquareFile(file, 1000, 0.82);
      postImageFiles.push(resized);
    }

    renderPostImagePreview();
    postImageInput.value = "";
  } catch (error) {
    showAlert("画像の読み込みに失敗しました。");
  }
});

submitPostBtn?.addEventListener("click", async () => {
  if (!currentUser) {
    showAlert("ログインしてください。");
    return;
  }

  const text = postText?.value.trim() || "";

  if (!text) {
    showAlert("本文を入力してください。");
    return;
  }

  if (text.length > 140) {
    showAlert("140字以内で入力してください。");
    return;
  }

  if (!currentProfile) {
    showAlert("プロフィールの読み込みがまだ終わっていません。");
    return;
  }

  try {
    submitPostBtn.disabled = true;
    submitPostBtn.textContent = "投稿中...";

    const imageUrls = [];

    for (const file of postImageFiles) {
      const url = await uploadFileToStorage(
        file,
        `posts/${currentUser.uid}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
      );
      imageUrls.push(url);
    }

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      nickname: currentProfile.nickname || "ななし",
      userId: currentProfile.userId || "user0001",
      text,
      images: imageUrls,
      createdAt: serverTimestamp()
    });

    postText.value = "";
    charCount.textContent = "0 / 140";
    postImageFiles = [];
    renderPostImagePreview();
    showPage("timeline");
  } catch (error) {
    console.error(error);
    showAlert("投稿に失敗しました。");
  } finally {
    submitPostBtn.disabled = false;
    submitPostBtn.textContent = "投稿";
  }
});

// -------------------------
// 表示
// -------------------------
function createPostCard(post, isMyPost = false) {
  const card = document.createElement("div");
  card.className = "post-card";

  const meta = document.createElement("div");
  meta.className = "post-meta";

  const userBlock = document.createElement("div");
  userBlock.className = "post-user-block";

  const user = document.createElement("span");
  user.className = "post-user";
  user.textContent = isMyPost ? "わたし" : (post.nickname || "ななし");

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

  if (Array.isArray(post.images) && post.images.length > 0) {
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

  const selectedMinutes = timeToMinutes(convertValueToTime(timeSlider?.value || 0));
  const searchValue = sanitizeUserId(userSearchInput?.value || "");

  timelineFeed.innerHTML = "";

  const filtered = allPosts
    .filter((post) => {
      const minutesAgo = getMinutesAgoFromCreatedAt(post.createdAt);
      const withinSelected = minutesAgo <= selectedMinutes;
      const within25h = minutesAgo <= TIMELINE_LIMIT_MINUTES;
      const matchesSearch = !searchValue || (post.userId || "").includes(searchValue);

      return withinSelected && within25h && matchesSearch;
    });

  if (filtered.length === 0) {
    timelineFeed.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔭</div>
        <h2>この条件の投稿はまだないみたい</h2>
        <p>時間や検索条件を変えてみよう</p>
      </div>
    `;
    return;
  }

  filtered.forEach((post) => {
    timelineFeed.appendChild(createPostCard(post, false));
  });
}

function renderMyPosts() {
  if (!myPostsList) return;

  myPostsList.innerHTML = "";

  if (!currentUser) {
    myPostsList.innerHTML = `
      <div class="post-card">
        <p>ログインすると自分の投稿が見られます。</p>
      </div>
    `;
    return;
  }

  const mine = allPosts.filter((post) => post.uid === currentUser.uid);

  if (mine.length === 0) {
    myPostsList.innerHTML = `
      <div class="post-card">
        <p>まだ投稿がありません。</p>
      </div>
    `;
    return;
  }

  mine.forEach((post) => {
    myPostsList.appendChild(createPostCard(post, true));
  });
}

userSearchInput?.addEventListener("input", renderTimeline);

// -------------------------
// Firestore購読
// -------------------------
const postsQuery = query(
  collection(db, "posts"),
  orderBy("createdAt", "desc")
);

onSnapshot(postsQuery, (snapshot) => {
  allPosts = snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data()
  }));

  renderTimeline();
  renderMyPosts();
});

// -------------------------
// 相対時間更新
// -------------------------
function startRelativeTimeAutoRefresh() {
  if (relativeTimeTimer) clearInterval(relativeTimeTimer);

  relativeTimeTimer = setInterval(() => {
    renderTimeline();
    renderMyPosts();
  }, 60 * 1000);
}

// -------------------------
// 認証状態
// -------------------------
onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  updateAuthStatus(user);

  if (!user) {
    currentProfile = null;
    applyProfile(defaultProfile);
    renderMyPosts();
    return;
  }

  try {
    currentProfile = await fetchProfile(user.uid);
    applyProfile(currentProfile);
    renderMyPosts();
  } catch (error) {
    console.error(error);
    showAlert("プロフィールの読み込みに失敗しました。");
  }
});

// -------------------------
// 初期表示
// -------------------------
applyProfile(defaultProfile);
showPage("timeline");
startRelativeTimeAutoRefresh();