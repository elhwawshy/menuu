document.addEventListener('DOMContentLoaded', function () {
    // ========== هنا تعدّل بداية ونهاية أرقام الصور ==========
    const START_PAGE = 0;   // يبدأ من صورة رقم 0 (الغلاف)
    const END_PAGE = 14;    // آخر صورة رقم 14 (لو آخر صورة عندك 13 غيّر الرقم ده لـ 13)
    const TOTAL_PAGES = END_PAGE - START_PAGE + 1;

    const CANDIDATE_FOLDERS = ['images/', ''];
    const CANDIDATE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.JPG', '.JPEG', '.PNG', '.jpg.jpg'];

    let detectedPattern = null;

    const bookElement = document.getElementById('book');
    const pageWraps = [];
    const loadedState = new Array(TOTAL_PAGES).fill(false);
    const loadingState = new Array(TOTAL_PAGES).fill(false);

    // 1. إنشاء الصفحات بداية من START_PAGE (صفر)
    for (let i = 0; i < TOTAL_PAGES; i++) {
        const pageNum = START_PAGE + i;
        const isCover = (i === 0 || i === TOTAL_PAGES - 1);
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
                <div class="loading-label">Loading Page ${pageNum}...</div>
            </div>
            <img class="menu-photo" alt="Menu Page ${pageNum}" decoding="async">
        `;

        pageDiv.appendChild(wrap);
        bookElement.appendChild(pageDiv);
        pageWraps.push(wrap);
    }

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

    // 2. دالة التحميل الذكي
    function loadPageImage(index, highPriority = false) {
        if (index < 0 || index >= TOTAL_PAGES) return Promise.resolve();
        if (loadedState[index] || loadingState[index]) return Promise.resolve();

        loadingState[index] = true;
        const pageNum = START_PAGE + index;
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

    // 3. التحميل التلقائي في الخلفية
    async function preloadAllInBackground() {
        await loadPageImage(0, true);
        await Promise.all([
            loadPageImage(1, true),
            loadPageImage(2, true)
        ]);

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

    // 4. تشغيل الكتاب بأبعاد مطابقة لورقة المنيو (نسبة 3:4 بدون مطّ)
    const isMobile = window.innerWidth < 820;
    const pageFlip = new St.PageFlip(bookElement, {
        width: 400,
        height: 550,
        size: "stretch",
        minWidth: 280,
        maxWidth: 480,
        minHeight: 385,
        maxHeight: 660,
        showCover: true,
        maxShadowOpacity: 0.4,
        mobileScrollSupport: false,
        usePortrait: isMobile,
        swipeDistance: 25,
        flippingTime: 700
    });

    pageFlip.loadFromHTML(document.querySelectorAll('.page'));
    preloadAllInBackground();

    // 5. أزرار التنقل ومؤشر الصفحات
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const indicator = document.getElementById('page-indicator');

    nextBtn.addEventListener('click', () => pageFlip.flipNext());
    prevBtn.addEventListener('click', () => pageFlip.flipPrev());

    pageFlip.on('flip', (e) => {
        const currentIndex = e.data;
        const pageNum = START_PAGE + currentIndex;
        prioritizeAround(currentIndex);

        if (currentIndex === 0) {
            indicator.textContent = "Cover";
        } else if (currentIndex === TOTAL_PAGES - 1) {
            indicator.textContent = "Back";
        } else {
            indicator.textContent = `${pageNum} / ${END_PAGE}`;
        }
    });
});
