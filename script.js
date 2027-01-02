const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== Profile photos (light / dark variants, responsive WebP) =====
// Each <picture data-profile> holds a <source> for the system colour scheme and an <img>.
// Setting both to the same set makes the site theme win; the browser fetches nothing new
// when the set is unchanged.
const PROFILE_SRCSET = {
    dark: 'assets/profile-720.webp 720w, assets/profile.webp 1085w',
    light: 'assets/profile-light-720.webp 720w, assets/profile-light.webp 1085w'
};
function applyProfileTheme(theme) {
    const key = theme === 'light' ? 'light' : 'dark';
    // The hero photo is the same in both themes.
    document.querySelectorAll('picture[data-profile]:not([data-profile="hero"])').forEach(pic => {
        const set = PROFILE_SRCSET[key];
        pic.querySelectorAll('source, img').forEach(el => {
            if (el.getAttribute('srcset') !== set) el.setAttribute('srcset', set);
        });
    });
}

// ===== Theme (light / dark) =====
(function initTheme() {
    const root = document.documentElement;
    let stored = null;
    try { stored = localStorage.getItem('portfolio-theme'); } catch (e) {}
    if (stored !== 'light' && stored !== 'dark') {
        stored = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    root.setAttribute('data-theme', stored);

    // Switch profile images based on initial theme
    applyProfileTheme(stored);
    labelThemeButton(stored);

    // Listen for system theme changes if no manual preference
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
        try {
            if (!localStorage.getItem('portfolio-theme')) {
                root.setAttribute('data-theme', e.matches ? 'light' : 'dark');
                applyProfileTheme(e.matches ? 'light' : 'dark');
                labelThemeButton(e.matches ? 'light' : 'dark');
                document.dispatchEvent(new CustomEvent('portfolio:themechange', { detail: { theme: e.matches ? 'light' : 'dark' } }));
            }
        } catch (err) {}
    });
})();

// The button says what a press will do, so it follows the theme from the first load.
function labelThemeButton(theme) {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    const label = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
}

function setTheme(theme) {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('portfolio-theme', theme); } catch (e) {}
    labelThemeButton(theme);
    // Switch profile images based on theme
    applyProfileTheme(theme);
    document.dispatchEvent(new CustomEvent('portfolio:themechange', { detail: { theme: theme } }));
}
const themeToggleBtn = document.getElementById('themeToggle');
if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        setTheme(next);
    });
}
const PARTICLE_COLORS = {
    dark: ['255, 202, 24', '255, 255, 255'],
    light: ['20, 20, 20', '255, 202, 24']
};
function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}
function particleColor() {
    const set = PARTICLE_COLORS[currentTheme()];
    return set[Math.floor(Math.random() * set.length)];
}

// ===== Back button closes an open viewer or popup instead of leaving the page =====
const overlayHistory = (() => {
    let closeOpen = null;
    window.addEventListener('popstate', () => {
        if (!closeOpen) return;
        const close = closeOpen;
        closeOpen = null;
        close();
    });
    return {
        opened(close) {
            if (!closeOpen) history.pushState({ overlay: true }, '');
            closeOpen = close;
        },
        // Closed with the X, Escape or the backdrop: take the extra history step away again.
        closed() {
            if (!closeOpen) return;
            closeOpen = null;
            if (history.state?.overlay) history.back();
        }
    };
})();

// ===== Particle Canvas =====
const canvas = document.getElementById('particles');
const ctx = canvas.getContext('2d');
let particles = [];
let mouseX = 0;
let mouseY = 0;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
});

class Particle {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.speedY = (Math.random() - 0.5) * 0.5;
        this.opacity = Math.random() * 0.5 + 0.1;
        this.color = particleColor();
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        // Mouse interaction
        const dx = mouseX - this.x;
        const dy = mouseY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) {
            this.x -= dx * 0.01;
            this.y -= dy * 0.01;
        }

        if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
            this.reset();
        }
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${this.color}, ${this.opacity})`;
        ctx.fill();
    }
}

// Create particles
const particleCount = reducedMotion ? 0 : Math.min(window.innerWidth < 768 ? 22 : 55, Math.floor(window.innerWidth / 24));
for (let i = 0; i < particleCount; i++) {
    particles.push(new Particle());
}

let particleFrame;
function animateParticles() {
    cancelAnimationFrame(particleFrame);
    if (document.hidden || reducedMotion || document.body.dataset.motion === 'false' ||
        document.body.dataset.embers === 'false') return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles.forEach(p => {
        p.update();
        p.draw();
    });

    // Draw connections
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 120) {
                ctx.beginPath();
                ctx.strokeStyle = `rgba(${currentTheme() === 'light' ? '20, 20, 20' : '255, 202, 24'}, ${0.08 * (1 - dist / 120)})`;
                ctx.lineWidth = 0.5;
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }
    }

    particleFrame = requestAnimationFrame(animateParticles);
}
// Start the (decorative) particles only once the page has finished loading and the main thread is idle.
function startParticlesWhenIdle() {
    const start = () => animateParticles();
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 200);
}
if (document.readyState === 'complete') startParticlesWhenIdle();
else window.addEventListener('load', startParticlesWhenIdle, { once: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !reducedMotion) animateParticles(); });
// Recolor particles when the theme changes.
document.addEventListener('portfolio:themechange', () => {
    particles.forEach(p => { p.color = particleColor(); });
});

// ===== Navigation =====
const nav = document.getElementById('nav');
const navToggle = document.getElementById('navToggle');
const navLinks = document.querySelector('.nav-links');

// Scroll Progress Indicator
const scrollProgressBar = document.getElementById('scrollProgressBar');
function updateScrollProgress() {
    if (!scrollProgressBar) return;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight > 0) {
        const scrolled = (window.scrollY / docHeight) * 100;
        scrollProgressBar.style.width = Math.min(100, Math.max(0, scrolled)) + '%';
    }
}

window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
        nav.classList.add('scrolled');
    } else {
        nav.classList.remove('scrolled');
    }
    updateScrollProgress();
}, { passive: true });

window.addEventListener('resize', updateScrollProgress);
updateScrollProgress();

const compactNav = matchMedia('(max-width: 960px)');
function setMenu(open) {
    navToggle.classList.toggle('active', open);
    navLinks.classList.toggle('active', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navLinks.inert = compactNav.matches && !open;
}
navToggle.addEventListener('click', () => {
    const opening = !navLinks.classList.contains('active');
    setMenu(opening);
    if (opening) navLinks.querySelector('a').focus({preventScroll:true});
});
document.querySelectorAll('.nav-link, .nav-logo, .nav-cta').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navLinks.classList.contains('active')) { setMenu(false); navToggle.focus(); }
});
document.addEventListener('click', e => { if (!nav.contains(e.target)) setMenu(false); });
compactNav.addEventListener('change', () => setMenu(false));
nav.addEventListener('focusout', e => {
    if (e.relatedTarget && !nav.contains(e.relatedTarget)) setMenu(false);
});
setMenu(false);

// Show the actual values immediately, including on deep-linked sections.
document.querySelectorAll('.skill-card[data-percent]').forEach(card => {
    card.querySelector('.skill-progress')?.style.setProperty('width', card.dataset.percent + '%');
});

// ===== Landing page only: contact form, intro reel, video and project popups =====
// work.html shares this file but has none of these sections.
if (document.getElementById('contactForm')) {
// ===== Contact Form =====
const contactForm = document.getElementById('contactForm');

const messageField = contactForm.elements.namedItem('message');
messageField.addEventListener('input', () => messageField.setCustomValidity(''));
contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const btn = contactForm.querySelector('.btn-submit');
    if (btn.disabled) return;
    if (!messageField.value.trim()) {
        messageField.setCustomValidity('Enter a message.');
        messageField.reportValidity();
        return;
    }
    const originalText = btn.innerHTML;
    const formData = new FormData(contactForm);
    const subject = String(formData.get('subject_display') || '').trim();
    formData.set('subject', subject ? 'Portfolio Inquiry: ' + subject : 'New Portfolio Inquiry');
    formData.delete('subject_display');
    const status = document.getElementById('formStatus');
    status.textContent = 'Sending your message…';

    btn.innerHTML = '<span>Sending...</span>';
    btn.disabled = true;

    try {
        const response = await fetch(contactForm.action, {
            method: 'POST',
            body: formData,
            headers: { 'Accept': 'application/json' },
            signal: window.AbortSignal?.timeout?.(20000)
        });

        const result = await response.json();
        if (response.ok && result.success) {
            btn.innerHTML = '<span>Message Sent!</span><i class="fas fa-check"></i>';
            btn.style.background = 'linear-gradient(135deg, #22c55e, #16a34a)';
            contactForm.reset();
            status.textContent = 'Thank you. Your message has been sent.';

            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.style.background = '';
                btn.disabled = false;
            }, 3000);
        } else {
            throw new Error('Failed');
        }
    } catch (error) {
        status.textContent = error.name === 'TimeoutError'
            ? 'Delivery could not be confirmed. Please check before retrying.'
            : 'Message could not be sent. Please retry or contact me by email or WhatsApp.';
        btn.innerHTML = '<span>Error — Try Again</span><i class="fas fa-exclamation"></i>';
        btn.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';

        setTimeout(() => {
            btn.innerHTML = originalText;
            btn.style.background = '';
            btn.disabled = false;
        }, 3000);
    }
});

// Native fragment navigation preserves deep links, keyboard focus and history.
const navTargets = Array.from(navLinks.querySelectorAll('a[href^="#"]'), link => {
    const section = document.querySelector(link.hash);
    section.tabIndex = -1;
    return {link, section};
});
function updateActiveLink() {
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    for (const {link, section} of navTargets) {
        const rect = section.getBoundingClientRect();
        const active = atBottom ? section.id === 'contact' : rect.top <= 100 && rect.bottom > 100;
        if (active === link.classList.contains('active')) continue;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    }
}
window.addEventListener('scroll', updateActiveLink, { passive:true });
window.addEventListener('resize', updateActiveLink);
updateActiveLink();

// Leave native controls available without JavaScript and throughout playback.
if (document.getElementById('introVideo')) {
const introVideo = document.getElementById('introVideo');
const introPlayBtn = document.getElementById('introPlayBtn');
const introError = document.getElementById('introError');

function showIntroPoster() {
    introVideo.controls = false;
    introPlayBtn.hidden = false;
}

function showIntroError() {
    introError.hidden = false;
    introVideo.controls = true;
    introPlayBtn.hidden = true;
}

showIntroPoster();

// Load the poster only as the reel nears the viewport, so it never competes with the hero photo.
(function lazyIntroPoster() {
    const setPoster = () => {
        const { poster, posterSmall } = introVideo.dataset;
        introVideo.poster = introVideo.clientWidth * devicePixelRatio > 1000 ? poster : posterSmall;
    };
    if (!('IntersectionObserver' in window)) { setPoster(); return; }
    const io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) { io.disconnect(); setPoster(); }
    }, { rootMargin: '600px 0px' });
    io.observe(introVideo);
})();

introPlayBtn.addEventListener('click', () => {
    introError.hidden = true;
    introPlayBtn.hidden = true;
    introVideo.controls = true;
    introVideo.focus({preventScroll:true});
    introVideo.play().catch(error => {
        if (error.name !== 'AbortError') showIntroError();
    });
});
introVideo.addEventListener('playing', () => { introError.hidden = true; });
introVideo.addEventListener('error', showIntroError);
introVideo.querySelector('source').addEventListener('error', showIntroError);
introVideo.addEventListener('ended', () => {
    const focused = document.activeElement === introVideo;
    introVideo.load();
    showIntroPoster();
    if (focused) introPlayBtn.focus({preventScroll:true});
});
}

// ===== Video Modal =====
const videoModal = document.getElementById('videoModal');
const videoFrame = document.getElementById('videoFrame');
const videoModalClose = document.getElementById('videoModalClose');

document.querySelectorAll('.video-trigger').forEach(trigger => {
    trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const videoId = trigger.getAttribute('data-video');
        videoFrame.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
        videoModal.classList.add('active');
        videoModal.showModal();
        overlayHistory.opened(closeVideoModal);
        document.body.style.overflow = 'hidden';
    });
});

function closeVideoModal() {
    videoModal.classList.remove('active');
    videoModal.close();
    videoFrame.removeAttribute('src');
    document.body.style.overflow = '';
    overlayHistory.closed();
}

videoModalClose.addEventListener('click', closeVideoModal);

videoModal.addEventListener('click', (e) => {
    if (e.target === videoModal) {
        closeVideoModal();
    }
});

videoModal.addEventListener('cancel', e => {
    e.preventDefault();
    closeVideoModal();
});

// ===== Project Detail Modal =====
const projectModal = document.getElementById('projectModal');
const projectModalContent = document.getElementById('projectModalContent');
const projectDetailContent = document.getElementById('projectDetailContent');
const projectModalClose = document.getElementById('projectModalClose');
let lastFocusElement = null;

const projectDetails = {
    '3d-cgi': {
        videoId: 'zpDXjtl4hls',
        category: '3D & VFX',
        title: "Jugaarhi: The Adventure Continues — VFX & CGI Glimpses",
        subtitle: 'My work as a VFX artist, CGI artist, colour grader and editor on Hamad Zaheer’s fantasy feature film',
        sections: [
            {
                icon: 'fas fa-film',
                heading: 'My work on the film',
                content: `
                    <p><em>Jugaarhi: The Adventure Continues</em> is Hamad Zaheer’s fantasy feature film. I made the CGI in Blender and worked on the visual effects in After Effects, on the colour grading and on the edit.</p>
                    <p><a href="jugaarhi.html">Read about my work on Jugaarhi</a></p>
                    <div class="software-tags">
                        <span class="software-tag"><i class="fas fa-cube"></i> Blender 3D</span>
                        <span class="software-tag"><i class="fas fa-magic"></i> After Effects</span>
                        <span class="software-tag"><i class="fas fa-video"></i> Premiere Pro</span>
                        <span class="software-tag"><i class="fas fa-sun"></i> DaVinci Resolve</span>
                        <span class="software-tag"><i class="fas fa-fire"></i> EmberGen</span>
                        <span class="software-tag"><i class="fas fa-image"></i> Photoshop</span>
                        <span class="software-tag"><i class="fas fa-pen-nib"></i> Illustrator</span>
                    </div>
                `
            }
        ]
    },
    'madiotic': {
        videoId: 'heXCfJPTP-k',
        category: 'YouTube Channel',
        title: 'Madiotic — Travel Vlogs & Cinematic Edits',
        subtitle: 'Travel films edited with Premiere Pro, DaVinci Resolve, After Effects & more',
        channelHeader: true,
        channelBanner: '',
        channelAvatar: 'https://yt3.googleusercontent.com/ytc/AIdro_mSYwn7SoRGrjr2NAUoVu17xOhA4g_9XmU1xywDzG5fbm0=s240-c-k-c0x00ffffff-no-rj',
        channelName: 'Madiotic',
        channelSubs: '3.37K Subscribers',
        channelDesc: 'Hamad Zaheer’s channel of cinematic travel vlogs, adventure documentaries & highlight reels from Azad Kashmir, Pakistan & around the world. I worked in Team Madiotic as a VFX artist and video editor on its videos.',
        channelUrl: 'https://www.youtube.com/channel/UCmCXdyQ-zh-mJEQcpq3d4Xg?sub_confirmation=1',
        sections: [
            {
                icon: 'fas fa-youtube',
                heading: 'Channel Overview',
                content: `
                    <p><strong>Madiotic</strong> is Hamad Zaheer’s YouTube channel of cinematic travel vlogs, adventure documentaries and highlight reels from Azad Kashmir, Pakistan and around the world. It is not my channel; I worked in Team Madiotic as a VFX artist and video editor on its videos.</p>
                    <p>From drone shots of Leepa Valley to paragliding adventures in Muzaffarabad — each video showcases professional-level editing, color grading, sound design, and storytelling using <strong>Premiere Pro, DaVinci Resolve, After Effects, and Blender 3D</strong>.</p>
                    <div class="project-detail-stats">
                        <div class="project-detail-stat">
                            <span class="project-detail-stat-number">57</span>
                            <span class="project-detail-stat-label">Videos Published</span>
                        </div>
                        <div class="project-detail-stat">
                            <span class="project-detail-stat-number">92.2K</span>
                            <span class="project-detail-stat-label">Total Views</span>
                        </div>
                        <div class="project-detail-stat">
                            <span class="project-detail-stat-number">3.37K</span>
                            <span class="project-detail-stat-label">Subscribers</span>
                        </div>
                    </div>
                `
            },
            {
                icon: 'fas fa-play-circle',
                heading: 'All Videos',
                content: `
                    <div class="yt-inline-player" id="ytInlinePlayer">
                        <iframe id="ytInlineFrame" src="https://www.youtube.com/embed/heXCfJPTP-k?rel=0" title="Video Player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
                    </div>
                    <div class="yt-video-grid">
                        <div class="yt-video-item yt-video-active" onclick="openYtVideo('heXCfJPTP-k', this)">
                            <img src="https://i1.ytimg.com/vi/heXCfJPTP-k/hqdefault.jpg" alt="The Mighty 12 HAZARI" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">The Mighty 12 HAZARI | Leepa Valley</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 1,857 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('I6pTnEHmsb4', this)">
                            <img src="https://i2.ytimg.com/vi/I6pTnEHmsb4/hqdefault.jpg" alt="12 Hazari Leepa Valley Episode 02" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">12 Hazari | Leepa Valley | Episode 02</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 760 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('m816D5fWD3c', this)">
                            <img src="https://i2.ytimg.com/vi/m816D5fWD3c/hqdefault.jpg" alt="12 Hazari Leepa Valley Episode 01" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">12 Hazari | Leepa Valley | Episode 01</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 639 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('0d_PKDYAL3c', this)">
                            <img src="https://i1.ytimg.com/vi/0d_PKDYAL3c/hqdefault.jpg" alt="Neelum Valley Sharda Arangkel" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Neelum Valley | Sharda | Arangkel</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 603 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('WhzCzCUHerk', this)">
                            <img src="https://i4.ytimg.com/vi/WhzCzCUHerk/hqdefault.jpg" alt="Sultan Almaas Exclusive Interview" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Sultan Almaas | Exclusive Interview</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 481 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('s64fmaaEsuk', this)">
                            <img src="https://i4.ytimg.com/vi/s64fmaaEsuk/hqdefault.jpg" alt="Cycling in Kashmir" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Cycling in Kashmir | Sudhan Gali to Chakaar</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 353 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('uXNTX-8D8ek', this)">
                            <img src="https://i2.ytimg.com/vi/uXNTX-8D8ek/hqdefault.jpg" alt="Ganga Choti" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Till My Heart Goes LA LA LA | Ganga Choti</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 343 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('6Ivq1PqWZTg', this)">
                            <img src="https://i3.ytimg.com/vi/6Ivq1PqWZTg/hqdefault.jpg" alt="Cycling Downhill Ganga Choti" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Cycling in Downhill Traffic | Ganga Choti</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 317 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('ZFRMVdnZnsM', this)">
                            <img src="https://i3.ytimg.com/vi/ZFRMVdnZnsM/hqdefault.jpg" alt="Paragliding" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Taking Game Slow | Paragliding</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 297 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('25RSC7vhYkU', this)">
                            <img src="https://i3.ytimg.com/vi/25RSC7vhYkU/hqdefault.jpg" alt="Dubai Tour Highlights" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Dubai Tour Highlights | UAE, KSA, BAH</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 262 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('w7InWvI-0i0', this)">
                            <img src="https://i4.ytimg.com/vi/w7InWvI-0i0/hqdefault.jpg" alt="Relaxing Cycling Chakaar to Dhani" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Relaxing & Cycling | Chakaar to Dhani</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 258 views</span>
                            </div>
                        </div>
                        <div class="yt-video-item" onclick="openYtVideo('RFLsCGqXbK4', this)">
                            <img src="https://i3.ytimg.com/vi/RFLsCGqXbK4/hqdefault.jpg" alt="Relaxing Cycling Village" loading="lazy">
                            <div class="yt-video-play"><i class="fas fa-play"></i></div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">Relaxing & Cycling Around Village</span>
                                <span class="yt-video-views"><i class="fas fa-eye"></i> 181 views</span>
                            </div>
                        </div>
                        <a href="https://www.youtube.com/channel/UCmCXdyQ-zh-mJEQcpq3d4Xg?sub_confirmation=1" target="_blank" rel="noopener noreferrer" class="yt-video-item yt-view-more-card">
                            <div class="yt-view-more-icon">
                                <i class="fab fa-youtube"></i>
                            </div>
                            <div class="yt-video-info">
                                <span class="yt-video-title">View More Videos on YouTube</span>
                                <span class="yt-video-views"><i class="fas fa-external-link-alt"></i> Subscribe for more</span>
                            </div>
                        </a>
                    </div>
                `
            },
            {
                icon: 'fas fa-tools',
                heading: 'Software Used & My Role',
                content: `
                    <p>Here's the software I used while working on <strong>Madiotic</strong> videos, and how:</p>

                    <h3 style="margin:20px 0 10px; font-size:1rem;"><i class="fas fa-video" style="color:var(--accent-light); margin-right:6px;"></i> Video Editing — Premiere Pro</h3>
                    <p>These videos were edited in <strong>Adobe Premiere Pro</strong>. This includes:</p>
                    <ul>
                        <li><strong>Timeline editing</strong> — Cutting, trimming, and arranging raw footage into a polished final video</li>
                        <li><strong>Audio mixing</strong> — Balancing background music, voiceover, and natural sounds for a cinematic listening experience</li>
                        <li><strong>Speed ramping</strong> — Creating dramatic slow-motion and time-lapse sequences for drone and action shots</li>
                        <li><strong>Multi-track editing</strong> — Layering drone footage, ground camera shots, GoPro clips, and B-roll into seamless sequences</li>
                        <li><strong>Export optimization</strong> — Rendering in 4K and 1080p at the right bitrate for YouTube's best quality</li>
                    </ul>

                    <h3 style="margin:20px 0 10px; font-size:1rem;"><i class="fas fa-sun" style="color:var(--accent-light); margin-right:6px;"></i> Color Grading — DaVinci Resolve</h3>
                    <p>After editing in Premiere Pro, every video goes through <strong>DaVinci Resolve</strong> for professional color grading:</p>
                    <ul>
                        <li><strong>Cinematic color grading</strong> — Applying rich, film-like color tones to make Kashmir's landscapes look breathtaking</li>
                        <li><strong>Shot matching</strong> — Matching colors across different cameras (drone, phone, action cam) so every clip looks consistent</li>
                        <li><strong>Sky and landscape enhancement</strong> — Boosting blues in skies, greens in valleys, and warm tones in sunsets</li>
                        <li><strong>Low-light correction</strong> — Fixing exposure and noise in dawn, dusk, and night footage</li>
                        <li><strong>LUT application</strong> — Using custom Look-Up Tables for a signature Madiotic color style</li>
                    </ul>

                    <h3 style="margin:20px 0 10px; font-size:1rem;"><i class="fas fa-image" style="color:var(--accent-light); margin-right:6px;"></i> Thumbnails — Photoshop</h3>
                    <p>Every YouTube thumbnail is designed in <strong>Adobe Photoshop</strong>:</p>
                    <ul>
                        <li><strong>Photo compositing</strong> — Combining the best frames from each video into one eye-catching thumbnail image</li>
                        <li><strong>Color enhancement</strong> — Boosting saturation, contrast, and clarity to make thumbnails pop in the YouTube feed</li>
                        <li><strong>Text overlays</strong> — Adding bold, readable text with shadows and outlines for maximum click-through rate</li>
                        <li><strong>Face retouching</strong> — Enhancing expressions and skin tones for engaging, professional-looking thumbnails</li>
                        <li><strong>Before/After effects</strong> — Adding visual effects, glows, and dramatic lighting to thumbnails</li>
                    </ul>

                    <h3 style="margin:20px 0 10px; font-size:1rem;"><i class="fas fa-pen-nib" style="color:var(--accent-light); margin-right:6px;"></i> Branding & Graphics — Illustrator</h3>
                    <p><strong>Adobe Illustrator</strong> is used for all vector-based branding on the channel:</p>
                    <ul>
                        <li><strong>Channel logo</strong> — Designing the Madiotic logo as a scalable vector that looks sharp at any size</li>
                        <li><strong>Lower thirds</strong> — Creating clean, animated name tags and location labels that appear in videos</li>
                        <li><strong>Watermark design</strong> — Designing the Madiotic watermark that appears in the corner of every video</li>
                        <li><strong>Intro/outro graphics</strong> — Creating vector-based title cards, end screens, and subscribe animations</li>
                        <li><strong>Social media graphics</strong> — Designing consistent branding elements for Instagram, Facebook, and TikTok</li>
                    </ul>

                    <h3 style="margin:20px 0 10px; font-size:1rem;"><i class="fas fa-magic" style="color:var(--accent-light); margin-right:6px;"></i> Motion Graphics — After Effects</h3>
                    <p>Advanced motion graphics and effects in <strong>Adobe After Effects</strong>:</p>
                    <ul>
                        <li><strong>Animated titles</strong> — Creating cinematic opening titles and location reveals for each vlog</li>
                        <li><strong>Map animations</strong> — Designing animated travel route maps showing the journey path</li>
                        <li><strong>Text animations</strong> — Adding kinetic typography and animated captions throughout videos</li>
                        <li><strong>Transitions</strong> — Creating custom whip-pan, zoom, and light-leak transitions between scenes</li>
                    </ul>

                    <div class="software-tags">
                        <span class="software-tag"><i class="fas fa-video"></i> Premiere Pro — Video Editing</span>
                        <span class="software-tag"><i class="fas fa-sun"></i> DaVinci Resolve — Color Grading</span>
                        <span class="software-tag"><i class="fas fa-image"></i> Photoshop — Thumbnails</span>
                        <span class="software-tag"><i class="fas fa-pen-nib"></i> Illustrator — Branding</span>
                        <span class="software-tag"><i class="fas fa-magic"></i> After Effects — Motion Graphics</span>
                    </div>
                `
            },
            {
                icon: 'fas fa-external-link-alt',
                heading: 'Watch on YouTube',
                content: `
                    <p>Watch all these videos directly on YouTube, subscribe to the channel for new content, and follow Madiotic on social media for behind-the-scenes content.</p>
                    <a href="https://www.youtube.com/channel/UCmCXdyQ-zh-mJEQcpq3d4Xg?sub_confirmation=1" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="margin-top:8px;">
                        <i class="fab fa-youtube"></i> <span>Subscribe on YouTube</span>
                    </a>
                `
            }
        ]
    }
};

function openProjectDetail(projectKey) {
    const project = projectDetails[projectKey];
    if (!project) return;

    projectDetailContent.dataset.project = projectKey;
    let headerHTML = '';
    if (project.channelHeader) {
        headerHTML = `
            <div class="yt-channel-header">
                <div class="yt-channel-banner" style="background: linear-gradient(135deg, #050505 0%, #141414 40%, #303030 100%);">
                    ${project.channelBanner ? `<img src="${project.channelBanner}" alt="Channel Banner" class="yt-channel-banner-img" onerror="this.style.display='none'">` : ''}
                </div>
                <div class="yt-channel-profile">
                    <img src="${project.channelAvatar}" alt="${project.channelName}" class="yt-channel-avatar" onerror="this.src='https://i1.ytimg.com/vi/heXCfJPTP-k/hqdefault.jpg'">
                </div>
                <div class="yt-channel-info">
                    <h2 class="yt-channel-name">${project.channelName}</h2>
                    <span class="yt-channel-subs"><i class="fas fa-users"></i> <span id="ytSubsText">${project.channelSubs}</span></span>
                    <p class="yt-channel-desc">${project.channelDesc}</p>
                    <a href="${project.channelUrl}" target="_blank" rel="noopener noreferrer" class="yt-channel-subscribe">
                        <i class="fab fa-youtube"></i> Subscribe on YouTube
                    </a>
                </div>
            </div>
        `;
    } else {
        headerHTML = `
            <div class="project-detail-video">
                <iframe src="https://www.youtube.com/embed/${project.videoId}?autoplay=0&rel=0" title="Project Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
            </div>
        `;
    }

    let sectionsHTML = '';
    project.sections.forEach(section => {
        sectionsHTML += `
            <div class="project-detail-section">
                <h3><i class="${section.icon}"></i> ${section.heading}</h3>
                ${section.content}
            </div>
        `;
    });

    const viewMoreHTML = '';

    projectDetailContent.innerHTML = `
        ${headerHTML}
        <span class="project-detail-category">${project.category}</span>
        <h2 id="projectModalTitle">${project.title}</h2>
        <p class="project-detail-subtitle">${project.subtitle}</p>
        ${sectionsHTML}
        ${viewMoreHTML}
    `;

    projectDetailContent.querySelectorAll('div.yt-video-item').forEach(item => {
        item.setAttribute('role', 'button');
        item.tabIndex = 0;
        item.addEventListener('keydown', e => {
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                item.click();
            }
        });
    });

    projectModalContent.scrollTop = 0;
    projectModal.classList.add('active');
    projectModal.showModal();
    overlayHistory.opened(closeProjectModal);
    document.body.style.overflow = 'hidden';
}

function closeProjectModal() {
    projectModal.classList.remove('active');
    projectModal.close();
    projectDetailContent.innerHTML = '';
    document.body.style.overflow = '';
    overlayHistory.closed();
}

projectModalClose.addEventListener('click', closeProjectModal);

projectModal.addEventListener('click', (e) => {
    if (e.target === projectModal) {
        closeProjectModal();
    }
});

projectModal.addEventListener('cancel', e => {
    e.preventDefault();
    closeProjectModal();
});

// Open project detail when clicking portfolio card button
document.querySelectorAll('button.portfolio-card-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        const card = btn.closest('.portfolio-item');
        const category = card.getAttribute('data-category');
        if (card.dataset.project) {
            openProjectDetail(card.dataset.project);
        } else if (category === '3d') {
            openProjectDetail('3d-cgi');
        } else if (category === 'youtube') {
            openProjectDetail('madiotic');
        }
    });
});

// Open project detail when clicking portfolio image
document.querySelectorAll('.portfolio-image').forEach(img => {
    img.addEventListener('click', () => {
        const card = img.closest('.portfolio-item');
        const category = card.getAttribute('data-category');
        if (card.dataset.project) {
            openProjectDetail(card.dataset.project);
        } else if (category === '3d') {
            openProjectDetail('3d-cgi');
        } else if (category === 'youtube') {
            openProjectDetail('madiotic');
        }
    });
});

function openYtVideo(videoId, el) {
    const inlineFrame = document.getElementById('ytInlineFrame');
    if (inlineFrame) {
        inlineFrame.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
        document.getElementById('ytInlinePlayer').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    } else {
        // Fallback for 3D project — update top video iframe
        const content = document.getElementById('projectDetailContent');
        const topVideo = content.querySelector('.project-detail-video iframe');
        if (topVideo) {
            topVideo.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
            document.getElementById('projectModalContent').scrollTop = 0;
        }
    }
    // Highlight active video
    document.querySelectorAll('.yt-video-item').forEach(item => item.classList.remove('yt-video-active'));
    if (el) el.classList.add('yt-video-active');
}

// Keyboard support for the project image buttons.
document.querySelectorAll('.portfolio-image').forEach(image => {
    image.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); image.click(); }
    });
});
window.openYtVideo = openYtVideo;
} // end landing page only

// Teaser stills play in place; without JavaScript, or with a modified click, they open YouTube.
document.querySelectorAll('a[data-youtube]').forEach(link => {
    link.addEventListener('click', e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const frame = document.createElement('iframe');
        frame.className = 'inline-youtube';
        frame.src = `https://www.youtube.com/embed/${link.dataset.youtube}?autoplay=1&rel=0`;
        frame.title = link.dataset.title;
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        link.replaceWith(frame);
        frame.focus();
    });
});

document.getElementById('copyrightYear').textContent = new Date().getFullYear();

/* ============================================================
   ENHANCEMENTS (merged from enhancements.js)
   Scroll progress, back to top, tools marquee.
   ============================================================ */
(function () {
    'use strict';
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function $(s, r) { return (r || document).querySelector(s); }

    // Back to top (appears after 600px)
    var topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'fab-top';
    topBtn.inert = true;
    topBtn.setAttribute('aria-label', 'Back to top');
    topBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    topBtn.addEventListener('click', function () {
        var top = document.getElementById('hero');
        if (!top) { window.scrollTo({top: 0, behavior: reduce ? 'auto' : 'smooth'}); document.getElementById('main').focus({preventScroll:true}); return; }
        top.focus({preventScroll:true});
        location.hash = 'hero';
        scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
    document.body.appendChild(topBtn);

    var ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
            topBtn.classList.toggle('show', scrollY > 600);
            topBtn.inert = scrollY <= 600;
            ticking = false;
        });
    }
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Tools marquee under the hero
    var hero = $('.hero');
    if (hero) {
        var tools = [
            ['fa-cube', 'Blender 3D'], ['fa-pen-nib', 'Photoshop'], ['fa-bezier-curve', 'Illustrator'],
            ['fa-film', 'After Effects'], ['fa-video', 'Premiere Pro'], ['fa-layer-group', 'Figma'],
            ['fa-palette', 'DaVinci Resolve'], ['fa-fire', 'EmberGen']
        ];
        var items = tools.map(function (t) { return '<span><i class="fas ' + t[0] + '"></i>' + t[1] + '</span>'; }).join('');
        var strip = document.createElement('div');
        strip.className = 'tool-marquee';
        strip.setAttribute('aria-label', 'Tools I use');
        strip.innerHTML = '<div class="tool-marquee-track">' + items + '<span style="display:contents" aria-hidden="true">' + items + '</span></div>';
        hero.insertAdjacentElement('afterend', strip);
    }

})();
/* ============================================================
   v3 interactions — ambient spotlight, appearance customizer,
   AI lab
   ============================================================ */
(function () {
    'use strict';

    // ===== Appearance Customizer =====
    function readPreference(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }
    function savePreference(key, value) {
        try { localStorage.setItem(key, value); } catch { /* Private browsing */ }
    }
    var paletteBtn = document.getElementById('themePalette');
    var palettePopup = document.getElementById('palettePopup');
    var allPaletteItems = Array.from(document.querySelectorAll('.palette-item'));
    var body = document.body;
    var html = document.documentElement;

    // ---- Accent color ----
    var accentItems = Array.from(document.querySelectorAll('.palette-item[data-theme-color]'));
    var savedColor = readPreference('portfolio-accent');

    function applyColorTheme(color) {
        if (!color) return;
        html.setAttribute('data-theme-color', color);
        accentItems.forEach(function (item) {
            item.setAttribute('aria-pressed', String(item.dataset.themeColor === color));
        });
    }

    // Brand yellow unless the visitor picks another colour. The old 'portfolio-theme-color' key was
    // saved on every visit, so it is ignored: otherwise returning visitors would keep purple.
    var brandColors = accentItems.map(function (item) { return item.dataset.themeColor; });
    applyColorTheme(brandColors.indexOf(savedColor) > -1 ? savedColor : 'visiotic');

    // ---- Nav logo icon ----
    var iconItems = Array.from(document.querySelectorAll('.palette-item[data-logo-icon]'));
    var savedIcon = readPreference('portfolio-logo-icon');
    var logoIconEl = document.querySelector('.nav-logo-mark i');

    function applyLogoIcon(iconClass) {
        if (!iconClass || !logoIconEl) return;
        logoIconEl.className = 'fas fa-' + iconClass + ' active-icon';
        html.setAttribute('data-logo-icon', iconClass);
        savePreference('portfolio-logo-icon', iconClass);
        iconItems.forEach(function (item) {
            item.setAttribute('aria-pressed', String(item.dataset.logoIcon === iconClass));
        });
    }

    applyLogoIcon('film');

    // Ambient effects are always on now; only the system reduced-motion setting turns motion off
    if (reducedMotion) body.setAttribute('data-motion', 'false');

    // ---- Ambient effect toggles ----
    var toggles = {
        motion: document.getElementById('toggleMotion'),
        embers: document.getElementById('toggleEmbers'),
        grid: document.getElementById('toggleGrid'),
        noise: document.getElementById('toggleNoise'),
        spotlight: document.getElementById('toggleSpotlight')
    };

    function applyToggle(key, el) {
        var on = el.checked;
        body.setAttribute('data-' + key, String(on));
        savePreference('portfolio-' + key, String(on));

        if (key === 'motion' || key === 'embers') animateParticles();
    }

    Object.keys(toggles).forEach(function (key) {
        var el = toggles[key];
        if (!el) return;
        var saved = readPreference('portfolio-' + key);
        if (saved !== null) el.checked = saved === 'true';
        if (key === 'motion' && reducedMotion) {
            el.checked = false;
            el.disabled = true;
            el.nextElementSibling.textContent = 'Reduced motion (system)';
        }
        body.setAttribute('data-' + key, String(el.checked));
        el.addEventListener('change', function () { applyToggle(key, el); });
    });

    // ---- Open/close + click handlers ----
    if (paletteBtn && palettePopup) {
        paletteBtn.addEventListener('click', function (e) {
            setMenu(false);
            var isOpen = palettePopup.classList.toggle('open');
            paletteBtn.setAttribute('aria-expanded', String(isOpen));
        });

        function closePalette(restoreFocus) {
            palettePopup.classList.remove('open');
            paletteBtn.setAttribute('aria-expanded', 'false');
            if (restoreFocus) paletteBtn.focus();
        }
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && palettePopup.classList.contains('open')) closePalette(true);
        });
        document.addEventListener('focusin', e => {
            if (!palettePopup.contains(e.target) && e.target !== paletteBtn) closePalette(false);
        });
        allPaletteItems.forEach(function (item) {
            item.addEventListener('click', function () {
                var color = item.getAttribute('data-theme-color');
                var icon = item.getAttribute('data-logo-icon');

                if (color) {
                    applyColorTheme(color);
                    savePreference('portfolio-accent', color);
                } else if (icon) {
                    applyLogoIcon(icon);
                }

                closePalette(true);
            });
        });

        document.addEventListener('click', function (e) {
            if (palettePopup.classList.contains('open') && !palettePopup.contains(e.target) && !paletteBtn.contains(e.target)) {
                closePalette(false);
            }
        });
    }

    var spotlight = document.querySelector('.ambient-spotlight');
    if (spotlight) {
        document.addEventListener('pointermove', function (e) {
            if (body.dataset.motion === 'false' || body.dataset.spotlight === 'false') return;
            spotlight.style.setProperty('--mx', (e.clientX / innerWidth * 100) + '%');
            spotlight.style.setProperty('--my', (e.clientY / innerHeight * 100) + '%');
        }, { passive: true });
    }

    var badgeLabel = document.getElementById('heroChipLabel');
    var chips = Array.from(document.querySelectorAll('.float-chip'));
    var skillsSection = document.getElementById('skills');
    var aiSection = document.getElementById('ai');

    function closeAllChips() {
        chips.forEach(function (c) { c.classList.remove('is-open'); });
    }

    chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
            closeAllChips();
            chip.classList.add('is-open');

            var skill = chip.dataset.skill;
            var model = chip.dataset.model;

            if (skill) {
                if (badgeLabel) badgeLabel.textContent = 'Now — ' + skill;
                var card = Array.from(skillsSection.querySelectorAll('.skill-card')).find(function (c) {
                    var h = c.querySelector('h3');
                    return h && h.textContent.trim() === skill;
                });
                if (card) {
                    card.classList.add('skill-card--flash');
                    card.addEventListener('animationend', function () { card.classList.remove('skill-card--flash'); }, { once: true });
                    setTimeout(function () { card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' }); }, 60);
                } else {
                    setTimeout(function () { skillsSection.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }); }, 60);
                }
                return;
            }

            if (model) {
                if (badgeLabel) badgeLabel.textContent = 'Exploring — ' + model;
                var modelCard = document.querySelector('.ai-model-card[data-model="' + model + '"]');
                document.querySelectorAll('.ai-model-card').forEach(function (c) {
                    c.classList.remove('is-open', 'is-focus');
                    c.setAttribute('aria-expanded', 'false');
                });
                if (modelCard) {
                    if (modelCard.hidden) document.querySelector('.ai-filter[data-filter=all]').click();
                    modelCard.classList.add('is-open', 'is-focus');
                    modelCard.setAttribute('aria-expanded', 'true');
                    setTimeout(function () { modelCard.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' }); }, 80);
                    var btn = modelCard.querySelector('button') || modelCard;
                    setTimeout(function () { btn.focus({ preventScroll: true }); }, 350);
                } else {
                    aiSection.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
                }
                return;
            }

            setTimeout(function () { aiSection.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }); }, 60);
        });
    });

    // Model shelf filters
    var filters = Array.from(document.querySelectorAll('.ai-filter'));
    var modelCards = Array.from(document.querySelectorAll('.ai-model-card'));
    filters.forEach(function (btn) {
        btn.addEventListener('click', function () {
            filters.forEach(function (b) {
                b.classList.remove('is-active');
                b.setAttribute('aria-pressed', 'false');
            });
            btn.classList.add('is-active');
            btn.setAttribute('aria-pressed', 'true');
            var cat = btn.dataset.filter;
            modelCards.forEach(function (c) {
                var show = cat === 'all' || c.dataset.cat === cat;
                c.toggleAttribute('hidden', !show);
                c.classList.remove('is-open', 'is-focus');
                c.setAttribute('aria-expanded', 'false');
            });
        });
    });

    modelCards.forEach(card => {
        card.setAttribute('aria-expanded', 'false');
        card.addEventListener('click', () => {
            const expanded = card.classList.toggle('is-open');
            card.setAttribute('aria-expanded', String(expanded));
        });
    });
})();

// ===== Work: viewer, category routes, search and previews =====
(function initClientWork() {
    const section = document.getElementById('work');
    const dialog = document.getElementById('workLightbox');
    if (!section || !dialog) return;

    const media = document.getElementById('workLbMedia');
    const caption = document.getElementById('workLbCaption');
    const tools = document.getElementById('workLbTools');
    let items = [];
    let index = 0;
    let opener = null;

    function visibleTiles(group) {
        return Array.from(group.querySelectorAll('.work-tile')).filter(t => !t.hidden);
    }

    function render() {
        const tile = items[index];
        media.textContent = '';
        let el;
        if (tile.dataset.workVideo) {
            el = document.createElement('video');
            el.src = tile.dataset.workVideo;
            el.poster = tile.dataset.workPoster || '';
            el.controls = true;
            el.autoplay = true;
            el.playsInline = true;
            el.preload = 'auto';
        } else {
            el = document.createElement('img');
            el.src = tile.dataset.workImage;
            el.alt = tile.dataset.workCaption || '';
            el.decoding = 'async';
        }
        media.appendChild(el);
        caption.textContent = tile.dataset.workCaption || '';
        tools.textContent = tile.dataset.workTools || '';
        const single = items.length < 2;
        dialog.querySelector('.work-lb-prev').hidden = single;
        dialog.querySelector('.work-lb-next').hidden = single;
    }

    function open(tile) {
        const group = tile.closest('[data-work-group]');
        items = visibleTiles(group);
        index = Math.max(0, items.indexOf(tile));
        opener = tile;
        render();
        document.documentElement.classList.add('work-lb-open');
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        overlayHistory.opened(close);
    }

    function step(dir) {
        if (items.length < 2) return;
        index = (index + dir + items.length) % items.length;
        render();
    }

    function close() {
        if (dialog.open) dialog.close();
    }

    dialog.addEventListener('close', () => {
        media.textContent = ''; // stops playback and frees the video
        document.documentElement.classList.remove('work-lb-open');
        overlayHistory.closed();
        if (opener) opener.focus({ preventScroll: true });
    });

    dialog.addEventListener('click', e => {
        const btn = e.target.closest('[data-lb]');
        if (btn) {
            const action = btn.dataset.lb;
            if (action === 'close') close();
            else step(action === 'next' ? 1 : -1);
            return;
        }
        // Click on the dark backdrop (outside the media) closes
        if (!e.target.closest('video, img, .work-lb-caption')) close();
    });

    dialog.addEventListener('keydown', e => {
        if (e.target.tagName === 'VIDEO' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return; // let the video seek
        if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });

    section.addEventListener('click', e => {
        const tile = e.target.closest('.work-tile');
        if (tile) open(tile);
    });

    // About: photos open in the same viewer
    const aboutGallery = document.querySelector('.about-avatar');
    if (aboutGallery) aboutGallery.addEventListener('click', e => {
        const tile = e.target.closest('.work-tile');
        if (tile) open(tile);
    });

    // Search, tabs and filters exist only on work.html; the landing teaser just uses the viewer.
    const query = document.getElementById('workSearch');
    const all = [...section.querySelectorAll('.work-tile')];
    let timer, preview;
    if (query) initFilters();
    function initFilters() {
    const groups = [...section.querySelectorAll('[data-work-group]')];
    const tabs = [...section.querySelectorAll('.work-tabs a')];
    const reset = document.getElementById('clearWork');
    const count = document.getElementById('workCount');
    const rails = [...section.querySelectorAll('.work-rail')];
    const records = all.map(tile => {
        const {workCaption, workTools, workVideo} = tile.dataset;
        const category = tile.closest('[data-work-group]').dataset.workGroup;
        const label = tile.closest('[data-work-group]').querySelector('h3').textContent;
        const text = [workCaption, workTools, label, tile.dataset.keywords, tile.closest(".work-format").querySelector("h4").textContent, workVideo ? 'video' : 'image'].join(' ').toLowerCase();
        return {tile, category, text};
    });
    let active = 'work';

    function updateRail(rail) {
        const buttons = rail.closest('.work-format').querySelectorAll('[data-rail-dir]');
        const max = rail.scrollWidth - rail.clientWidth;
        buttons.forEach(button => {
            button.disabled = Number(button.dataset.railDir) < 0 ? rail.scrollLeft < 2 : rail.scrollLeft >= max - 2;
        });
        buttons[0].parentElement.hidden = max <= 2;
    }
    rails.forEach(rail => {
        rail.closest('.work-format').querySelectorAll('[data-rail-dir]').forEach(button => {
            button.addEventListener('click', () => rail.scrollBy({
                left: Number(button.dataset.railDir) * rail.clientWidth * .85,
                behavior: reducedMotion ? 'instant' : 'smooth'
            }));
        });
        rail.addEventListener('scroll', () => updateRail(rail), {passive:true});
        new ResizeObserver(() => updateRail(rail)).observe(rail);
    });

    function filterWork() {
        stopPreview();
        const words = query.value.trim().toLowerCase().split(/\s+/);
        let total = 0;
        document.getElementById('showreel').hidden = !!query.value.trim();
        records.forEach(({tile,category,text}) => {
            const matches = (active === 'work' || active === 'work-' + category)
                && words.every(word => text.includes(word));
            tile.hidden = !matches;
            if (matches) total++;
        });
        groups.forEach(group => {
            group.hidden = !group.querySelector('.work-tile:not([hidden])');
            group.querySelectorAll('.work-format').forEach(block => {
                block.hidden = !block.querySelector('.work-tile:not([hidden])');
            });
        });
        tabs.forEach(tab => {
            if (tab.hash === '#' + active) tab.setAttribute('aria-current','true');
            else tab.removeAttribute('aria-current');
        });
        reset.hidden = !query.value && active === 'work';
        count.textContent = total + (total === 1 ? ' piece' : ' pieces');
        document.getElementById('workEmpty').hidden = total > 0;
        rails.forEach(rail => { rail.scrollLeft = 0; updateRail(rail); });
    }

    function selectWork(fromShortcut = false) {
        if (location.hash === '#showreel') {
            history.replaceState(null, '', '#work-design');
            document.getElementById('showreel').open = true;
            fromShortcut = true;
        }
        const hash = location.hash || '#work';
        if (!tabs.some(tab => tab.hash === hash)) return;
        active = hash.slice(1);
        if (fromShortcut) query.value = '';
        filterWork();
        if (fromShortcut) {
            section.focus({preventScroll:true});
            section.scrollIntoView({block:'start'});
        }
    }
    query.addEventListener('input', filterWork);
    reset.addEventListener('click', () => {
        query.value = '';
        history.pushState(null,'','#work');
        selectWork();
        query.focus({preventScroll:true});
    });
    document.querySelectorAll('.hero-disciplines a, .hero-cta a[href="#work"], #navLinks a[href="#work"], .work-tabs a, .discipline-link[href^="#work-"]').forEach(link => {
        link.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (location.hash !== link.hash) history.pushState(null,'',link.hash);
            const within = link.closest('.work-tabs');
            if (within) {
                active = link.hash.slice(1);
                filterWork();
            } else selectWork(true);
        });
    });
    window.addEventListener('hashchange', () => selectWork());
    if (location.hash.startsWith('#work') || location.hash === '#showreel') selectWork();
    else filterWork();

    } // end initFilters

    // Load a single silent preview only when a visitor lingers over a video.
    function stopPreview() {
        clearTimeout(timer);
        if (!preview) return;
        preview.pause();
        preview.removeAttribute('src');
        preview.load();
        preview.remove();
        preview = null;
    }
    all.filter(tile => tile.dataset.workVideo).forEach(tile => {
        tile.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse' || reducedMotion || navigator.connection?.saveData ||
                document.body.dataset.motion === 'false' || dialog.open) return;
            stopPreview();
            timer = setTimeout(() => {
                const video = document.createElement('video');
                preview = video;
                video.muted = true;
                video.playsInline = true;
                video.setAttribute('aria-hidden','true');
                video.className = 'work-preview';
                video.src = tile.dataset.workVideo;
                tile.querySelector('img').after(video);
                video.addEventListener('playing', () => video.classList.add('ready'), {once:true});
                video.addEventListener('timeupdate', () => {
                    if (video.currentTime >= 5) video.pause();
                });
                video.play().catch(() => { if (preview === video) stopPreview(); });
            }, 400);
        });
        tile.addEventListener('pointerleave', stopPreview);
    });
    section.addEventListener('click', stopPreview, true);
    document.addEventListener('visibilitychange', stopPreview);
    let startPoint;
    media.addEventListener('touchstart', e => {
        startPoint = e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    media.addEventListener('touchend', e => {
        if (!startPoint || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - startPoint.clientX;
        const dy = e.changedTouches[0].clientY - startPoint.clientY;
        const bottom = media.firstElementChild?.getBoundingClientRect().bottom;
        if (startPoint.clientY < bottom - 55 && Math.abs(dx) > Math.max(55, 2*Math.abs(dy))) step(dx < 0 ? 1 : -1);
        startPoint = null;
    }, {passive:true});
})();


// ===== About: play the avatar clip only while it is on screen =====
(function initAvatarClip() {
    const video = document.querySelector('.about-avatar-clip video');
    if (!video) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        video.controls = true;
        video.src = video.dataset.src;
        return;
    }
    if (!('IntersectionObserver' in window)) {
        video.src = video.dataset.src;
        video.autoplay = true;
        return;
    }
    new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                if (!video.getAttribute('src')) video.src = video.dataset.src;
                video.play().catch(() => {});
            } else if (video.getAttribute('src')) {
                video.pause();
            }
        });
    }, { rootMargin: '200px' }).observe(video);
})();
