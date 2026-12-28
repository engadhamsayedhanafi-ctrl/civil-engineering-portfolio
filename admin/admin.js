document.addEventListener("DOMContentLoaded", () => {
    const config = window.PORTFOLIO_SUPABASE_CONFIG;
    const defaults = window.PORTFOLIO_DEFAULTS;
    const loginView = document.querySelector("#loginView");
    const passwordSetupView = document.querySelector("#passwordSetupView");
    const dashboardView = document.querySelector("#dashboardView");
    const loginForm = document.querySelector("#loginForm");
    const passwordSetupForm = document.querySelector("#passwordSetupForm");
    const loginButton = document.querySelector("#loginButton");
    const loginStatus = document.querySelector("#loginStatus");
    const passwordSetupButton = document.querySelector("#passwordSetupButton");
    const passwordSetupStatus = document.querySelector("#passwordSetupStatus");
    const dashboardStatus = document.querySelector("#dashboardStatus");
    const tabsElement = document.querySelector("#editorTabs");
    const panelElement = document.querySelector("#editorPanel");
    const saveButton = document.querySelector("#saveButton");
    const signOutButton = document.querySelector("#signOutButton");
    const previewFrame = document.querySelector("#portfolioPreview");

    const categories = [
        ["site", "Site identity"],
        ["navigation", "Navigation"],
        ["theme", "Colors & typography"],
        ["hero", "Home / hero"],
        ["about", "About"],
        ["projects", "Projects"],
        ["skills", "Skills"],
        ["sketchbook", "Drawing gallery"],
        ["contact", "Contact & footer"],
        ["layout", "Sections"]
    ];
    const sectionNames = {
        home: "Home",
        about: "About",
        projects: "Projects",
        skills: "Skills",
        sketchbook: "Drawing gallery",
        contact: "Contact"
    };

    let client;
    let draft;
    let activeCategory = "site";
    let uploadingCount = 0;

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function mergeWithDefaults(base, incoming) {
        if (Array.isArray(base)) {
            if (!Array.isArray(incoming)) return clone(base);
            if (base.length === 0) {
                return incoming.filter((item) => typeof item === "string").slice(0, 10);
            }
            if (base.length !== incoming.length) return clone(base);
            return base.map((item, index) => mergeWithDefaults(item, incoming[index]));
        }
        if (base && typeof base === "object") {
            if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
                return clone(base);
            }
            return Object.fromEntries(
                Object.keys(base).map((key) => [
                    key,
                    mergeWithDefaults(base[key], incoming[key])
                ])
            );
        }
        return typeof incoming === typeof base ? incoming : base;
    }

    function getPath(value, path) {
        return path.split(".").reduce((current, key) => {
            if (current === null || current === undefined) return undefined;
            return current[key];
        }, value);
    }

    function setPath(value, path, nextValue) {
        const keys = path.split(".");
        const finalKey = keys.pop();
        const parent = keys.reduce((current, key) => current[key], value);
        parent[finalKey] = nextValue;
    }

    function setStatus(element, message, kind) {
        element.textContent = message;
        if (kind) element.dataset.kind = kind;
        else delete element.dataset.kind;
    }

    function isConfigured() {
        return config &&
            /^https:\/\/[^/]+\.supabase\.co\/?$/.test(config.url) &&
            typeof config.anonKey === "string" &&
            config.anonKey.length > 30 &&
            !config.anonKey.includes("YOUR_");
    }

    function isImagePath(path) {
        return /\.(image|portrait|logo|favicon|src)$/.test(path);
    }

    function imagePreviewUrl(value) {
        try {
            return new URL(value, new URL("../", window.location.href)).href;
        } catch {
            return value;
        }
    }

    function labelFor(key) {
        return key
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .replace(/([A-Za-z])(\d+)/g, "$1 $2")
            .replace(/^./, (letter) => letter.toUpperCase());
    }

    function previewCurrentDraft() {
        if (!previewFrame.contentWindow || !draft) return;
        previewFrame.contentWindow.postMessage({
            type: "portfolio-preview",
            content: draft
        }, "*");
    }

    function createField(path, key, value) {
        const wrapper = document.createElement("label");
        wrapper.className = "editor-field";

        const title = document.createElement("span");
        title.className = "field-label";
        title.textContent = labelFor(key);
        wrapper.append(title);

        const longText = /description|sideNote|quote|footerText|alt/i.test(key) ||
            (typeof value === "string" && value.length > 90);
        const colorField = path.startsWith("theme.") && /^#[0-9a-f]{6}$/i.test(value);
        let input;

        if (longText && !colorField) {
            input = document.createElement("textarea");
        } else {
            input = document.createElement("input");
            input.type = colorField ? "color" : "text";
        }

        input.value = value;
        input.dataset.path = path;
        input.setAttribute("aria-label", labelFor(key));
        input.addEventListener("input", () => {
            setPath(draft, path, input.value);
            const imagePreview = wrapper.querySelector(".image-preview");
            if (imagePreview) {
                imagePreview.src = imagePreviewUrl(input.value);
                imagePreview.hidden = false;
            }
            previewCurrentDraft();
            setStatus(dashboardStatus, "Unsaved changes. Save to publish.");
        });
        wrapper.append(input);

        if (isImagePath(path)) {
            const controls = document.createElement("div");
            controls.className = "image-controls";

            const preview = document.createElement("img");
            preview.className = "image-preview";
            preview.alt = `${labelFor(key)} preview`;
            preview.src = imagePreviewUrl(value);
            preview.addEventListener("error", () => {
                preview.hidden = true;
            });
            controls.append(preview);

            const fileInput = document.createElement("input");
            fileInput.type = "file";
            fileInput.accept = "image/jpeg,image/png,image/webp,image/gif";
            fileInput.setAttribute("aria-label", `Upload ${labelFor(key)}`);
            fileInput.addEventListener("change", () => uploadImage(fileInput, path, input, preview));
            controls.append(fileInput);
            wrapper.append(controls);
        }

        return wrapper;
    }

    function createEditorNode(value, path, key) {
        if (Array.isArray(value)) {
            const group = document.createElement("fieldset");
            group.className = "editor-fieldset";
            const legend = document.createElement("legend");
            legend.textContent = labelFor(key);
            group.append(legend);

            value.forEach((item, index) => {
                const itemPath = `${path}.${index}`;
                if (item && typeof item === "object") {
                    group.append(createEditorNode(item, itemPath, `${key} ${index + 1}`));
                } else {
                    group.append(createField(itemPath, `${key} ${index + 1}`, item));
                }
            });
            return group;
        }

        if (value && typeof value === "object") {
            const group = document.createElement("fieldset");
            group.className = "editor-fieldset";
            const legend = document.createElement("legend");
            legend.textContent = labelFor(key);
            group.append(legend);
            Object.entries(value).forEach(([childKey, childValue]) => {
                group.append(createEditorNode(childValue, `${path}.${childKey}`, childKey));
            });
            return group;
        }

        return createField(path, key, value);
    }

    function renderTabs() {
        tabsElement.replaceChildren();
        categories.forEach(([key, label]) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `editor-tab${key === activeCategory ? " is-active" : ""}`;
            button.textContent = label;
            button.setAttribute("aria-pressed", String(key === activeCategory));
            button.addEventListener("click", () => {
                activeCategory = key;
                renderTabs();
                renderPanel();
            });
            tabsElement.append(button);
        });
    }

    function renderLayoutPanel() {
        const heading = document.createElement("h2");
        heading.textContent = "Section order & visibility";
        panelElement.append(heading);

        const explanation = document.createElement("p");
        explanation.className = "auth-description";
        explanation.textContent = "Use the arrows to reorder the main sections. Contact remains at the bottom with the footer.";
        panelElement.append(explanation);

        const orderList = document.createElement("ol");
        orderList.className = "layout-list";
        draft.layout.sectionOrder.forEach((sectionId, index) => {
            const item = document.createElement("li");
            item.className = "layout-item";
            const name = document.createElement("span");
            name.textContent = sectionNames[sectionId] || sectionId;
            item.append(name);

            [["↑", -1, "Move up"], ["↓", 1, "Move down"]].forEach(([text, offset, label]) => {
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = text;
                button.setAttribute("aria-label", `${label} ${name.textContent}`);
                button.disabled = index + offset < 0 || index + offset >= draft.layout.sectionOrder.length;
                button.addEventListener("click", () => {
                    const target = index + offset;
                    [draft.layout.sectionOrder[index], draft.layout.sectionOrder[target]] =
                        [draft.layout.sectionOrder[target], draft.layout.sectionOrder[index]];
                    renderPanel();
                    previewCurrentDraft();
                    setStatus(dashboardStatus, "Unsaved changes. Save to publish.");
                });
                item.append(button);
            });
            orderList.append(item);
        });
        panelElement.append(orderList);

        const visibility = document.createElement("div");
        visibility.className = "layout-visibility";
        Object.entries(sectionNames).forEach(([sectionId, name]) => {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = !draft.layout.hiddenSections.includes(sectionId);
            checkbox.addEventListener("change", () => {
                draft.layout.hiddenSections = draft.layout.hiddenSections.filter((id) => id !== sectionId);
                if (!checkbox.checked) draft.layout.hiddenSections.push(sectionId);
                previewCurrentDraft();
                setStatus(dashboardStatus, "Unsaved changes. Save to publish.");
            });
            label.append(checkbox, document.createTextNode(` Show ${name}`));
            visibility.append(label);
        });
        panelElement.append(visibility);
    }

    function renderPanel() {
        panelElement.replaceChildren();
        if (activeCategory === "layout") {
            renderLayoutPanel();
            return;
        }

        const category = categories.find(([key]) => key === activeCategory);
        const heading = document.createElement("h2");
        heading.textContent = category ? category[1] : activeCategory;
        panelElement.append(heading);
        panelElement.append(createEditorNode(draft[activeCategory], activeCategory, category[1]));
    }

    async function uploadImage(input, path, textInput, preview) {
        const file = input.files && input.files[0];
        if (!file) return;
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
            setStatus(dashboardStatus, "Choose a supported image that is 10 MB or smaller.", "error");
            input.value = "";
            return;
        }

        uploadingCount += 1;
        saveButton.disabled = true;
        setStatus(dashboardStatus, `Uploading ${file.name}…`);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const objectPath = `${Date.now()}-${safeName}`;

        try {
            const { error } = await client
                .storage
                .from("portfolio-assets")
                .upload(objectPath, file, {
                    cacheControl: "3600",
                    contentType: file.type,
                    upsert: false
                });
            if (error) throw error;

            const { data } = client.storage.from("portfolio-assets").getPublicUrl(objectPath);
            setPath(draft, path, data.publicUrl);
            textInput.value = data.publicUrl;
            preview.src = data.publicUrl;
            preview.hidden = false;
            previewCurrentDraft();
            setStatus(dashboardStatus, "Image uploaded. Save changes to publish it.", "success");
        } catch (error) {
            console.error("Image upload failed:", error);
            setStatus(dashboardStatus, `Image upload failed: ${error.message}`, "error");
        } finally {
            uploadingCount -= 1;
            saveButton.disabled = uploadingCount > 0;
            input.value = "";
        }
    }

    async function loadContent() {
        setStatus(dashboardStatus, "Loading saved portfolio…");
        const { data, error } = await client
            .from("site_content")
            .select("content")
            .eq("id", "main")
            .maybeSingle();

        if (error) {
            setStatus(dashboardStatus, `Could not load content: ${error.message}`, "error");
            return;
        }

        if (!data) {
            draft = clone(defaults);
            const { error: insertError } = await client
                .from("site_content")
                .insert({ id: "main", content: draft });
            if (insertError) {
                setStatus(dashboardStatus, `Could not initialize content: ${insertError.message}`, "error");
                return;
            }
        } else {
            draft = mergeWithDefaults(defaults, data.content);
        }

        renderTabs();
        renderPanel();
        previewCurrentDraft();
        setStatus(dashboardStatus, "Connected. Edit a field to preview it, then save to publish.", "success");
    }

    async function saveContent() {
        if (!draft || uploadingCount) return;
        const contentToSave = clone(draft);
        saveButton.disabled = true;
        setStatus(dashboardStatus, "Saving changes…");

        try {
            const { error } = await client
                .from("site_content")
                .upsert({
                    id: "main",
                    content: contentToSave,
                    updated_at: new Date().toISOString()
                }, { onConflict: "id" });
            if (error) throw error;
            previewCurrentDraft();
            const hasNewerEdits = JSON.stringify(draft) !== JSON.stringify(contentToSave);
            setStatus(
                dashboardStatus,
                hasNewerEdits
                    ? "Saved. Newer edits remain unsaved."
                    : "Saved and published. Open portfolio pages update live.",
                hasNewerEdits ? undefined : "success"
            );
        } catch (error) {
            console.error("Saving portfolio content failed:", error);
            setStatus(dashboardStatus, `Save failed: ${error.message}`, "error");
        } finally {
            saveButton.disabled = uploadingCount > 0;
        }
    }

    async function showDashboard(user) {
        if (!user || !user.app_metadata || user.app_metadata.portfolio_admin !== true) {
            const { error } = await client.auth.signOut();
            setStatus(
                loginStatus,
                error
                    ? `This account is not authorized as the portfolio administrator. Sign-out failed: ${error.message}`
                    : "This account is not authorized as the portfolio administrator.",
                "error"
            );
            return;
        }

        loginView.hidden = true;
        dashboardView.hidden = false;
        signOutButton.hidden = false;
        await loadContent();
    }

    async function initialize() {
        if (!defaults || !isConfigured()) {
            loginButton.disabled = true;
            setStatus(
                loginStatus,
                "Admin is not connected yet. Add the Supabase project URL and publishable/anon key to js/supabase-config.js, then run the setup SQL.",
                "error"
            );
            return;
        }

        if (!window.supabase || typeof window.supabase.createClient !== "function") {
            loginButton.disabled = true;
            setStatus(loginStatus, "Supabase failed to load. Check the connection and try again.", "error");
            return;
        }

        client = window.supabase.createClient(config.url, config.anonKey);
        previewFrame.addEventListener("load", previewCurrentDraft);
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            loginButton.disabled = true;
            setStatus(loginStatus, "Signing in…");

            const formData = new FormData(loginForm);
            try {
                const { data, error } = await client.auth.signInWithPassword({
                    email: formData.get("email"),
                    password: formData.get("password")
                });
                if (error) {
                    setStatus(loginStatus, `Sign-in failed: ${error.message}`, "error");
                    return;
                }
                await showDashboard(data.user);
            } catch (error) {
                setStatus(loginStatus, `Sign-in failed: ${error.message}`, "error");
            } finally {
                loginButton.disabled = false;
            }
        });

        saveButton.addEventListener("click", saveContent);
        signOutButton.addEventListener("click", async () => {
            const { error } = await client.auth.signOut();
            if (error) {
                setStatus(dashboardStatus, `Sign-out failed: ${error.message}`, "error");
                return;
            }
            dashboardView.hidden = true;
            loginView.hidden = false;
            signOutButton.hidden = true;
            loginForm.reset();
            setStatus(loginStatus, "Signed out.");
        });

        const { data, error } = await client.auth.getSession();
        if (error) {
            setStatus(loginStatus, `Could not check the session: ${error.message}`, "error");
            return;
        }
        const authFlow = new URLSearchParams(window.location.hash.slice(1)).get("type");
        if (data.session && (authFlow === "invite" || authFlow === "recovery")) {
            loginView.hidden = true;
            passwordSetupView.hidden = false;
            passwordSetupForm.addEventListener("submit", async (event) => {
                event.preventDefault();
                const formData = new FormData(passwordSetupForm);
                const password = formData.get("password");
                if (password !== formData.get("confirmPassword")) {
                    setStatus(passwordSetupStatus, "The passwords do not match.", "error");
                    return;
                }

                passwordSetupButton.disabled = true;
                setStatus(passwordSetupStatus, "Setting your password…");
                try {
                    const { data: updated, error: updateError } = await client.auth.updateUser({ password });
                    if (updateError) throw updateError;
                    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
                    passwordSetupView.hidden = true;
                    await showDashboard(updated.user);
                } catch (error) {
                    setStatus(passwordSetupStatus, `Could not set password: ${error.message}`, "error");
                } finally {
                    passwordSetupButton.disabled = false;
                }
            });
            return;
        }
        if (data.session) await showDashboard(data.session.user);
    }

    initialize().catch((error) => {
        console.error("Admin dashboard initialization failed:", error);
        setStatus(loginStatus, `Dashboard initialization failed: ${error.message}`, "error");
    });
});
