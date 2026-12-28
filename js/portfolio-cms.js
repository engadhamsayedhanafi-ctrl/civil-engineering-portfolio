(function () {
    const defaults = window.PORTFOLIO_DEFAULTS;
    const config = window.PORTFOLIO_SUPABASE_CONFIG;

    if (!defaults) {
        console.error("Portfolio CMS defaults are missing.");
        return;
    }

    function getPath(value, path) {
        return path.split(".").reduce((current, key) => {
            if (current === null || current === undefined) return undefined;
            return current[key];
        }, value);
    }

    function mergeWithDefaults(base, incoming) {
        if (Array.isArray(base)) {
            if (!Array.isArray(incoming)) return base;
            if (base.length === 0) {
                return incoming.filter((item) => typeof item === "string").slice(0, 10);
            }
            if (incoming.length !== base.length) return base;
            return base.map((item, index) => mergeWithDefaults(item, incoming[index]));
        }

        if (base && typeof base === "object") {
            if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return base;
            return Object.fromEntries(
                Object.keys(base).map((key) => [
                    key,
                    mergeWithDefaults(base[key], incoming[key])
                ])
            );
        }

        return typeof incoming === typeof base ? incoming : base;
    }

    function safeUrl(value, image) {
        if (typeof value !== "string" || !value.trim()) return null;
        const url = value.trim();
        if (!/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")) {
            return url;
        }

        try {
            const parsed = new URL(url, window.location.href);
            const allowedProtocols = image
                ? ["http:", "https:", "file:"]
                : ["http:", "https:", "mailto:", "tel:"];
            return allowedProtocols.includes(parsed.protocol) ? url : null;
        } catch {
            return null;
        }
    }

    function applyContent(content) {
        const merged = mergeWithDefaults(defaults, content);

        document.querySelectorAll("[data-cms-text]").forEach((element) => {
            const value = getPath(merged, element.dataset.cmsText);
            if (typeof value === "string") element.textContent = value;
        });

        document.querySelectorAll("[data-cms-src]").forEach((element) => {
            const value = safeUrl(getPath(merged, element.dataset.cmsSrc), true);
            if (value) element.setAttribute("src", value);
        });

        document.querySelectorAll("[data-cms-alt]").forEach((element) => {
            const value = getPath(merged, element.dataset.cmsAlt);
            if (typeof value === "string") element.setAttribute("alt", value);
        });

        document.querySelectorAll("[data-cms-href]").forEach((element) => {
            const value = safeUrl(getPath(merged, element.dataset.cmsHref), false);
            if (value) element.setAttribute("href", value);
        });

        document.querySelectorAll("[data-cms-content]").forEach((element) => {
            const value = getPath(merged, element.dataset.cmsContent);
            if (typeof value === "string") element.setAttribute("content", value);
        });

        document.querySelectorAll("[data-cms-drawing-src]").forEach((element) => {
            const value = safeUrl(getPath(merged, element.dataset.cmsDrawingSrc), true);
            if (value) element.dataset.drawingSrc = value;
        });

        const root = document.documentElement;
        const themeProperties = {
            paper: "--paper",
            paperDeep: "--paper-deep",
            ink: "--ink",
            muted: "--muted",
            accent: "--accent"
        };

        Object.entries(themeProperties).forEach(([key, property]) => {
            const value = merged.theme[key];
            if (/^#[0-9a-f]{6}$/i.test(value)) {
                root.style.setProperty(property, value);
            }
        });

        if (typeof merged.theme.serif === "string") {
            root.style.setProperty("--serif", merged.theme.serif);
        }
        if (typeof merged.theme.sans === "string") {
            root.style.setProperty("--sans", merged.theme.sans);
        }
        document.title = merged.site.title;

        const main = document.querySelector("main");
        const sectionIds = ["home", "about", "projects", "skills", "sketchbook"];
        const orderedIds = [...new Set(
            merged.layout.sectionOrder.filter((id) => sectionIds.includes(id))
        )];
        const orderedSections = orderedIds
            .map((id) => document.getElementById(id))
            .filter(Boolean);

        if (main && orderedSections.length === sectionIds.length && orderedIds.length === sectionIds.length) {
            const dialog = main.querySelector("dialog");
            const fragment = document.createDocumentFragment();
            orderedSections.forEach((section) => fragment.append(section));
            main.insertBefore(fragment, dialog);
        }

        const allSectionIds = [...sectionIds, "contact"];
        allSectionIds.forEach((id) => {
            const section = document.getElementById(id);
            const hidden = merged.layout.hiddenSections.includes(id);
            if (section) section.classList.toggle("cms-hidden", hidden);
            document.querySelectorAll(`a[href="#${id}"]`).forEach((link) => {
                link.classList.toggle("cms-hidden", hidden);
            });
        });

        window.currentPortfolioContent = merged;
        document.documentElement.dataset.cmsStatus = "ready";
        return merged;
    }

    window.applyPortfolioPreview = applyContent;

    window.addEventListener("message", (event) => {
        if (window.parent === window || event.source !== window.parent) return;
        if (event.origin !== window.location.origin) return;
        if (event.data && event.data.type === "portfolio-preview") {
            applyContent(event.data.content);
        }
    });

    function isConfigured() {
        return config &&
            /^https:\/\/[^/]+\.supabase\.co\/?$/.test(config.url) &&
            typeof config.anonKey === "string" &&
            config.anonKey.length > 30 &&
            !config.anonKey.includes("YOUR_");
    }

    async function initializeLiveContent() {
        if (!isConfigured()) {
            document.documentElement.dataset.cmsStatus = "not-configured";
            return;
        }

        if (!window.supabase || typeof window.supabase.createClient !== "function") {
            console.error("Supabase client library did not load.");
            document.documentElement.dataset.cmsStatus = "offline";
            return;
        }

        const client = window.supabase.createClient(config.url, config.anonKey);
        let initialLoadStarted = false;
        let receivedLiveUpdate = false;

        client
            .channel("portfolio-content-live")
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "site_content",
                    filter: "id=eq.main"
                },
                (payload) => {
                    receivedLiveUpdate = true;
                    if (payload.new && payload.new.content) {
                        applyContent(payload.new.content);
                    }
                }
            )
            .subscribe((status) => {
                if (
                    ["SUBSCRIBED", "CHANNEL_ERROR", "TIMED_OUT"].includes(status) &&
                    !initialLoadStarted
                ) {
                    initialLoadStarted = true;
                    client
                        .from("site_content")
                        .select("content")
                        .eq("id", "main")
                        .maybeSingle()
                        .then(({ data, error }) => {
                            if (error) {
                                console.error("Could not load live portfolio content:", error.message);
                                document.documentElement.dataset.cmsStatus = "offline";
                                return;
                            }
                            if (data && data.content && !receivedLiveUpdate) {
                                applyContent(data.content);
                            }
                        })
                        .catch((error) => {
                            console.error("Could not load live portfolio content:", error);
                            document.documentElement.dataset.cmsStatus = "offline";
                        });
                }

                if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
                    console.error("Portfolio live updates are unavailable:", status);
                    document.documentElement.dataset.cmsStatus = "offline";
                }
            });
    }

    initializeLiveContent().catch((error) => {
        console.error("Portfolio CMS initialization failed:", error);
        document.documentElement.dataset.cmsStatus = "offline";
    });
})();
