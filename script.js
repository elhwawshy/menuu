document.addEventListener('DOMContentLoaded', function () {
    const TOTAL_PAGES = 14;
    const CANDIDATE_FOLDERS = ['images/', '']; // بيدور جوه مجلد images أو برّه جنب index.html
    const CANDIDATE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.JPG', '.JPEG', '.PNG', '.jpg.jpg'];

    let detectedPattern = null; // أول ما يلاقي أول صورة بيحفظ مكانها وامتدادها لباقي الصفحات

    const bookElement = document.getElementById('book');
    const pageWraps = [];
    const loadedState = new Array(TOTAL_PAGES).fill(false);
    const loadingState = new Array(TOTAL_PAGES).fill(false);

    // 1. إنشاء الـ 14 صفحة
    for (let i = 1; i <= TOTAL_PAGES; i++) {
        const isCover = (i === 1 || i === TOTAL_PAGES);
        const pageDiv = document.createElement('div');
        pageDiv.className = isCover ? 'page page-cover' : 'page';
        if (isCover) {
            pageDiv.setAttribute('data-density', 'hard');
        }

        const wrap = document.createElement('div');
        wrap.className = 'page-image-wrap';
        wrap.innerHTML = `
            <div class="blur-placeholder">
                <div class="blur-skeleton">
                    <div class="blur-title"></div>
                    <div class="blur-line"></div>
                    <div class="blur-line short"></div>
                    <div class="blur-line"></div>
                    <div class="blur-line short"></div>
                    <div class="blur-line"></div>
                    <div class="blur-line short"></div>
                </div>
                <div class="blur-photos">
                    <div class="blur-box"></div>
                    <div class="blur-box"></div>
                </div>
                <div class="loading-label">Loading Page ${i}...</div>
            </div>
            <img class="menu-photo" alt="Menu Page ${i}" decoding="async">
        `;

        pageDiv.appendChild(wrap);
        bookElement.appendChild(pageDiv);
        pageWraps.push(wrap);
    }

    // تجهيز قائمة المسارات المحتملة لكل صورة
    function getCandidates(pageNum) {
        const list = [];
        if (detectedPattern) {
            list.push({
                folder: detectedPattern.folder,
                ext: detectedPattern.ext,
                src: `${detectedPattern.folder}${pageNum}${detectedPattern.ext}`
            });
        }
        for (const folder of CANDIDATE_FOLDERS) {
            for (const ext of CANDIDATE_EXTS) {
                if (detectedPattern && detectedPattern.folder === folder && detectedPattern.ext === ext) {
                    continue;
                }
                list.push({ folder, ext, src: `${folder}${pageNum}${ext}` });
            }
        }
        return list;
    }

    // 2. دالة التحميل الذكي مع التجربة التلقائية للمسار والامتداد
    function loadPageImage(index, highPriority = false) {
        if (index < 0 || index >= TOTAL_PAGES) return Promise.resolve();
        if (loadedState[index] || loadingState[index]) return Promise.resolve();

        loadingState[index] = true;
        const pageNum = index + 1;
        const wrap = pageWraps[index];
        const img = wrap.querySelector('.menu-photo');
        const label = wrap.querySelector('.loading-label');
        const candidates = getCandidates(pageNum);

        if (highPriority) {
            img.setAttribute('fetchpriority', 'high');
        }

        return new Promise((resolve) => {
            let attempt = 0;

            function tryLoad() {
                if (attempt >= candidates.length) {
                    loadingState[index] = false;
                    wrap.classList.add('is-error');
                    label.textContent = `Not found: images/${pageNum}.jpg`;
                    resolve();
                    return;
                }

                const current = candidates[attempt];
                attempt++;

                const tempImg = new Image();
                tempImg.onload = () => {
                    if (!detectedPattern) {
                        detectedPattern = { folder: current.folder, ext: current.ext };
                    }
                    img.src = current.src;
                    const finish = () => {
                        loadedState[index] = true;
                        wrap.classList.add('is-loaded');
                        resolve();
                    };
                    if (img.decode) {
                        img.decode().catch(() => {}).finally(finish);
                    } else {
                        finish();
                    }
                };
                tempImg.onerror = tryLoad;
                tempImg.src = current.src;
            }

            tryLoad();
        });
    }

    // 3. التحميل التلقائي في الخلفية بسرعة
    async function preloadAllInBackground() {
        // نحمل الغلاف الأول عشان نلقط الامتداد والمجلد الصح فوراً
        await loadPageImage(0, true);

        // نحمل صفحة 2 و 3 فوراً
        await Promise.all([
            loadPageImage(1, true),
            loadPageImage(2, true)
        ]);

        // نحمل باقي الصفحات في الخلفية تلقائياً (صورتين في المرة)
        for (let i = 3; i < TOTAL_PAGES; i += 2) {
            await Promise.all([
                loadPageImage(i),
                loadPageImage(i + 1)
            ]);
        }
    }

    function prioritizeAround(pageIndex) {
        loadPageImage(pageIndex, true);
        loadPageImage(pageIndex + 1, true);
        loadPageImage(pageIndex + 2, false);
        loadPageImage(pageIndex - 1, false);
    }

    // 4. تشغيل الكتاب
    const isMobile = window.innerWidth < 820;
    const pageFlip = new St.PageFlip(bookElement, {
        width: 360,
        height: 640,
        size: "stretch",
        minWidth: 280,
        maxWidth: 440,
        minHeight: 520,
        maxHeight: 780,
        showCover: true,
        maxShadowOpacity: 0.45,
        mobileScrollSupport: false,
        usePortrait: isMobile,
        swipeDistance: 25,
        flippingTime: 700
    });

    pageFlip.loadFromHTML(document.querySelectorAll('.page'));
    preloadAllInBackground();

    // 5. أزرار التنقل
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const indicator = document.getElementById('page-indicator');

    nextBtn.addEventListener('click', () => pageFlip.flipNext());
    prevBtn.addEventListener('click', () => pageFlip.flipPrev());

    pageFlip.on('flip', (e) => {
        const currentPage = e.data;
        prioritizeAround(currentPage);

        if (currentPage === 0) {
            indicator.textContent = "Cover";
        } else if (currentPage === TOTAL_PAGES - 1) {
            indicator.textContent = "Back";
        } else {
            indicator.textContent = `${currentPage + 1} / ${TOTAL_PAGES}`;
        }
    });
});