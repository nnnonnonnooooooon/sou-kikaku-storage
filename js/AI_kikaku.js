const GAS_URL = "https://script.google.com/macros/s/AKfycbzBCgRkhaBSHU4grY8vHyu0tn_Fpptd1h1I-kBkSbsFYLdhOoQZKeEMjqz-0b1OHYLtrQ/exec";

let items = [];
let activeFilter = { period: null, category: null };

const form = document.getElementById("kikaku-form");
const formHeading = document.getElementById("form-heading");
const editIdInput = document.getElementById("edit-id");
const periodInput = document.getElementById("kikaku-period");
const categoryInput = document.getElementById("kikaku-category");
const dateInput = document.getElementById("kikaku-date");
const titleInput = document.getElementById("kikaku-title");
const descInput = document.getElementById("kikaku-desc");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const listEl = document.getElementById("kikaku-list");
const filterLabelEl = document.getElementById("active-filter-label");
const resetFilterBtn = document.getElementById("reset-filter-btn");

function periodLabel(period) {
    return period === "past" ? "過去企画" : "これからやりたい企画";
}

function updateFilterUI() {
    const menuLinks = document.querySelectorAll(".menu a[data-period]");
    menuLinks.forEach((link) => {
        const isMatch =
            link.dataset.period === activeFilter.period &&
            link.dataset.category === activeFilter.category;
        link.classList.toggle("is-active", isMatch);
    });

    if (!activeFilter.period && !activeFilter.category) {
        filterLabelEl.textContent = "表示中: すべて";
    } else {
        filterLabelEl.textContent = `表示中: ${periodLabel(activeFilter.period)} ＞ ${activeFilter.category}`;
    }
}

function getFilteredItems() {
    return items.filter((item) => {
        if (activeFilter.period && item.period !== activeFilter.period) return false;
        if (activeFilter.category && item.category !== activeFilter.category) return false;
        return true;
    });
}

function renderCards() {
    updateFilterUI();
    const filtered = getFilteredItems();
    listEl.innerHTML = "";

    if (filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "該当する企画はまだありません。上のフォームから登録してください。";
        listEl.appendChild(empty);
        return;
    }

    filtered.forEach((item) => {
        const card = document.createElement("article");
        card.className = "kikaku-card";

        const top = document.createElement("div");

        const badges = document.createElement("div");
        badges.className = "card-badges";

        const periodBadge = document.createElement("span");
        periodBadge.className = `badge ${item.period === "past" ? "badge-past" : "badge-future"}`;
        periodBadge.textContent = periodLabel(item.period);

        const categoryBadge = document.createElement("span");
        categoryBadge.className = "badge badge-category";
        categoryBadge.textContent = item.category;

        badges.append(periodBadge, categoryBadge);

        const title = document.getElementById ? document.createElement("h3") : null;
        title.className = "card-title";
        title.textContent = item.title;

        top.append(badges, title);

        if (item.date) {
            const dateEl = document.createElement("p");
            dateEl.className = "card-date";
            dateEl.textContent = `時期・日程: ${item.date}`;
            top.appendChild(dateEl);
        }

        if (item.desc) {
            const descEl = document.createElement("p");
            descEl.className = "card-desc";
            descEl.textContent = item.desc;
            top.appendChild(descEl);
        }

        const actions = document.createElement("div");
        actions.className = "card-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-small btn-secondary";
        editBtn.textContent = "編集";
        editBtn.addEventListener("click", () => startEdit(item.id));

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn btn-small btn-danger";
        deleteBtn.textContent = "削除";
        deleteBtn.addEventListener("click", () => deleteItem(item.id));

        actions.append(editBtn, deleteBtn);
        card.append(top, actions);
        listEl.appendChild(card);
    });
}

async function fetchItems() {
    listEl.innerHTML = '<div class="empty-state">読み込み中...</div>';
    try {
        const res = await fetch(GAS_URL, { method: "GET" });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "取得に失敗しました");
        items = Array.isArray(data.items) ? data.items : [];
        renderCards();
    } catch (err) {
        listEl.innerHTML = `<div class="empty-state">データの読み込みに失敗しました（${err.message}）。Googleログイン状態やアクセス権限を確認してください。</div>`;
    }
}

async function postAction(payload) {
    // GASのCORS制限を回避するため text/plain で送信
    const res = await fetch(GAS_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) {
        throw new Error(data.error || "保存に失敗しました");
    }
}

function resetForm() {
    editIdInput.value = "";
    form.reset();
    formHeading.textContent = "企画を登録する";
    submitBtn.textContent = "企画を登録";
    cancelEditBtn.hidden = true;
}

function startEdit(id) {
    const target = items.find((item) => item.id === id);
    if (!target) return;

    editIdInput.value = target.id;
    periodInput.value = target.period;
    categoryInput.value = target.category;
    dateInput.value = target.date || "";
    titleInput.value = target.title;
    descInput.value = target.desc || "";

    formHeading.textContent = "企画を編集する";
    submitBtn.textContent = "変更を保存";
    cancelEditBtn.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteItem(id) {
    const target = items.find((item) => item.id === id);
    if (!target) return;

    const ok = window.confirm(`「${target.title}」を削除しますか？`);
    if (!ok) return;

    try {
        await postAction({ action: "delete", id });
        if (editIdInput.value === id) {
            resetForm();
        }
        await fetchItems();
    } catch (err) {
        alert(`削除に失敗しました: ${err.message}`);
    }
}

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const title = titleInput.value.trim();
    if (!title) return;

    const payloadItem = {
        period: periodInput.value,
        category: categoryInput.value,
        date: dateInput.value.trim(),
        title,
        desc: descInput.value.trim(),
    };

    const editingId = editIdInput.value;
    submitBtn.disabled = true;

    try {
        if (editingId) {
            await postAction({
                action: "update",
                item: { id: editingId, ...payloadItem },
            });
        } else {
            const newId =
                typeof crypto !== "undefined" && crypto.randomUUID
                    ? crypto.randomUUID()
                    : String(Date.now());
            await postAction({
                action: "create",
                item: { id: newId, ...payloadItem },
            });
        }
        resetForm();
        await fetchItems();
    } catch (err) {
        alert(`登録・更新に失敗しました: ${err.message}`);
    } finally {
        submitBtn.disabled = false;
    }
});

cancelEditBtn.addEventListener("click", resetForm);

document.querySelectorAll(".menu a[data-period]").forEach((link) => {
    link.addEventListener("click", () => {
        activeFilter = {
            period: link.dataset.period,
            category: link.dataset.category,
        };
        renderCards();
    });
});

resetFilterBtn.addEventListener("click", () => {
    activeFilter = { period: null, category: null };
    renderCards();
});

fetchItems();
