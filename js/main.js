
/* =========================================================
ADHAM SAYED — PORTFOLIO INTERACTIONS
هذا الملف مسؤول عن التفاعلات والحركات، وليس التصميم.
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

const scrollProgress = document.querySelector("#scrollProgress");
const backToTop = document.querySelector("#backToTop");
const siteHeader = document.querySelector(".site-header");

function updateScrollEffects() {
    const scrollTop = window.scrollY;
    const documentHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = documentHeight > 0 ? (scrollTop / documentHeight) * 100 : 0;

    if (scrollProgress) {
        scrollProgress.style.width = `${progress}%`;
    }

    if (siteHeader) {
        siteHeader.classList.toggle("is-scrolled", scrollTop > 24);
    }

    if (backToTop) {
        backToTop.classList.toggle("is-visible", scrollTop > 600);
    }
}

updateScrollEffects();
window.addEventListener("scroll", updateScrollEffects, { passive: true });

if (backToTop) {
    backToTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

const revealItems = document.querySelectorAll(
    ".section-heading, .project-card, .about-image, .about-copy, .skill-item, .sketch-card, .contact-content"
);

revealItems.forEach((item) => item.classList.add("reveal"));

if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
        (entries, observer) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-visible");
                observer.unobserve(entry.target);
            });
        },
        { threshold: 0.12, rootMargin: "0px 0px -5% 0px" }
    );

    revealItems.forEach((item) => revealObserver.observe(item));
} else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
}

const drawingDialog = document.querySelector("#drawingDialog");
const drawingPreviewImage = document.querySelector("#drawingPreviewImage");
const drawingPreviewCaption = document.querySelector("#drawingPreviewCaption");
const drawingSlides = Array.from(document.querySelectorAll(".sketch-slide"));
let activeDrawingIndex = 0;

function showDrawing(index) {
    activeDrawingIndex = (index + drawingSlides.length) % drawingSlides.length;
    const slide = drawingSlides[activeDrawingIndex];
    const image = slide.querySelector("img");

    drawingPreviewImage.src = slide.dataset.drawingSrc;
    drawingPreviewImage.alt = image.alt;
    drawingPreviewCaption.textContent =
        `Engineering Drawing Sheet ${slide.dataset.sheet} · First-Year Civil Engineering`;

    if (!drawingDialog.open) {
        drawingDialog.showModal();
    }
}

drawingSlides.forEach((slide, index) => {
    slide.addEventListener("click", () => showDrawing(index));
});

document.querySelector("#drawingDialogClose").addEventListener("click", () => {
    drawingDialog.close();
});

document.querySelector("#drawingDialogPrev").addEventListener("click", () => {
    showDrawing(activeDrawingIndex - 1);
});

document.querySelector("#drawingDialogNext").addEventListener("click", () => {
    showDrawing(activeDrawingIndex + 1);
});

drawingDialog.addEventListener("click", (event) => {
    if (event.target === drawingDialog) {
        drawingDialog.close();
    }
});

drawingDialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
        showDrawing(activeDrawingIndex - 1);
    } else if (event.key === "ArrowRight") {
        showDrawing(activeDrawingIndex + 1);
    }
});

const reduceGalleryMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

document.querySelectorAll(".sketch-stack").forEach((stack) => {
    const slides = Array.from(stack.querySelectorAll(".sketch-slide"));
    const counter = stack.querySelector(".sketch-counter");
    let activeIndex = 0;
    let isPaused = false;

    function activateSlide(index) {
        activeIndex = index % slides.length;
        slides.forEach((slide, slideIndex) => {
            slide.classList.toggle("is-active", slideIndex === activeIndex);
        });
        counter.textContent =
            `${String(activeIndex + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    }

    activateSlide(activeIndex);
    stack.addEventListener("mouseenter", () => { isPaused = true; });
    stack.addEventListener("mouseleave", () => { isPaused = false; });
    stack.addEventListener("focusin", () => { isPaused = true; });
    stack.addEventListener("focusout", (event) => {
        if (!stack.contains(event.relatedTarget)) {
            isPaused = false;
        }
    });

    if (!reduceGalleryMotion) {
        window.setInterval(() => {
            if (!isPaused && !document.hidden && !drawingDialog.open) {
                activateSlide((activeIndex + 1) % slides.length);
            }
        }, 4200);
    }
});

/* 01 — تحديد عناصر القائمة من HTML. */
const menuToggle = document.querySelector("#menuToggle");
const menuClose = document.querySelector("#menuClose");
const menuBackdrop = document.querySelector("#menuBackdrop");
const mobileMenu = document.querySelector("#mobileMenu");

const mobileLinks = document.querySelectorAll(".mobile-nav-link");
const desktopLinks = document.querySelectorAll(".desktop-nav .nav-link");


/* 02 — تشغيل أيقونات Lucide.
    لو المكتبة لم تُحمّل بسبب انقطاع الإنترنت، سيظل الموقع قابلًا للتصفح. */
if (window.lucide) {
window.lucide.createIcons();
}


/* 03 — فتح القائمة وإغلاقها.
    isOpen = true يعني فتح القائمة.
    isOpen = false يعني إغلاق القائمة. */
function setMenuState(isOpen) {

/* إضافة أو إزالة الكلاس الذي يحرك القائمة في CSS. */
document.body.classList.toggle("menu-is-open", isOpen);

/* تحديث حالة زر القائمة لقارئات الشاشة. */
menuToggle.setAttribute("aria-expanded", String(isOpen));

menuToggle.setAttribute(
    "aria-label",
    isOpen ? "Close navigation menu" : "Open navigation menu"
);

/* توضيح حالة القائمة نفسها. */
mobileMenu.setAttribute("aria-hidden", String(!isOpen));


/* عند الفتح ينتقل التركيز إلى زر الإغلاق.
    عند الإغلاق يعود التركيز إلى زر الفتح. */
if (isOpen) {
    menuClose.focus();
} else {
    menuToggle.focus();
}
}


/* 04 — ربط أزرار القائمة بوظائفها. */

// الضغط على زر القائمة يفتحها.
menuToggle.addEventListener("click", () => {
setMenuState(true);
});

// الضغط على علامة X يغلق القائمة.
menuClose.addEventListener("click", () => {
setMenuState(false);
});

// الضغط على الخلفية المعتمة يغلق القائمة.
menuBackdrop.addEventListener("click", () => {
setMenuState(false);
});


/* 05 — عند اختيار قسم من القائمة:
    تُغلق القائمة ثم ينتقل المتصفح إلى القسم المطلوب. */
mobileLinks.forEach((link) => {

link.addEventListener("click", () => {
    setMenuState(false);
});

});


/* 06 — زر Escape يغلق القائمة عند استخدام لوحة المفاتيح. */
document.addEventListener("keydown", (event) => {

if (
    event.key === "Escape" &&
    document.body.classList.contains("menu-is-open")
) {
    setMenuState(false);
}

});


/* 07 — تعطيل الروابط المؤقتة التي لا تحتوي على حساب حقيقي.
    عندما تضيف روابطك الفعلية، استبدل href="#" بالرابط الصحيح
    واحذف الخاصية data-placeholder-link من الرابط. */
document.querySelectorAll("[data-placeholder-link]").forEach((link) => {

link.addEventListener("click", (event) => {

    if (link.getAttribute("href") === "#") {
    event.preventDefault();
    }

});

});


/* 08 — تحديد القسم الظاهر أثناء التمرير.
    عند ظهور قسم معين، يتغير شكل رابط القسم المقابل له
    في الهيدر وقائمة الموبايل. */
const observedSections = document.querySelectorAll(
"#home, #about, #projects, #sketchbook, #contact"
);

const allNavLinks = [
...desktopLinks,
...mobileLinks
];

function setActiveNavigation(activeHash) {
    allNavLinks.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("href") === activeHash);
    });
}

function activateContactAtPageBottom() {
    const reachedBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;

    if (reachedBottom) {
        setActiveNavigation("#contact");
    }
}

window.addEventListener("scroll", activateContactAtPageBottom, { passive: true });
window.addEventListener("resize", activateContactAtPageBottom);
activateContactAtPageBottom();

/* استخدام IntersectionObserver لمراقبة ظهور الأقسام.
    هذه الطريقة أفضل من فحص موضع الصفحة في كل حركة تمرير. */
if ("IntersectionObserver" in window) {

const sectionObserver = new IntersectionObserver(
    (entries) => {

    entries.forEach((entry) => {

        /* تجاهل القسم إذا لم يكن ظاهرًا في المنطقة المطلوبة. */
        if (!entry.isIntersecting) return;

        const reachedBottom =
            window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
        const activeHash = reachedBottom ? "#contact" : `#${entry.target.id}`;
        setActiveNavigation(activeHash);

    });

    },
    {
    /* تحديد المنطقة التي نعتبر فيها القسم نشطًا. */
    rootMargin: "-35% 0px -55% 0px",
    threshold: 0
    }
);

/* بدء مراقبة كل قسم من الأقسام الأساسية. */
observedSections.forEach((section) => {
    sectionObserver.observe(section);
});

}

});
