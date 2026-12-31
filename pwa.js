'use strict';
// PWA registration and Android / Galaxy S23 install experience for My Space.
(() => {
  const $ = (s) => document.querySelector(s);
  let deferredPrompt = null;

  function isStandalone() {
    return Boolean(
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true
    );
  }

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 3600);
  }

  function updateInstallUI() {
    const standalone = isStandalone();
    document.documentElement.classList.toggle('pwa-standalone', standalone);

    const headerBtn = $('#install-app-btn');
    if (headerBtn) {
      headerBtn.hidden = standalone || !deferredPrompt;
    }

    const settingsBtn = $('#install-app-settings');
    const settingsDesc = $('#install-app-desc');
    if (settingsBtn && settingsDesc) {
      if (standalone) {
        settingsBtn.textContent = '설치됨';
        settingsBtn.disabled = true;
        settingsDesc.textContent = '현재 스마트폰 앱 모드(전체화면)로 실행 중입니다.';
      } else if (deferredPrompt) {
        settingsBtn.textContent = '앱 설치';
        settingsBtn.disabled = false;
        settingsDesc.textContent = '홈 화면에 앱 아이콘을 추가하고 주소창 없이 바로 실행할 수 있습니다.';
      } else {
        settingsBtn.textContent = '설치 방법';
        settingsBtn.disabled = false;
        settingsDesc.textContent = '갤럭시 S23(Chrome / 삼성 인터넷)에서 홈 화면 앱으로 설치하는 방법을 안내합니다.';
      }
    }
  }

  async function handleInstallClick() {
    if (isStandalone()) {
      showToast('이미 앱으로 설치되어 실행 중입니다.');
      return;
    }
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      updateInstallUI();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') {
          showToast('My Space 앱 설치를 시작했습니다.');
        } else {
          showToast('설치가 취소되었습니다. 설정에서 언제든 다시 설치할 수 있습니다.');
        }
      } catch {
        openInstallGuide();
      }
      return;
    }
    openInstallGuide();
  }

  function openInstallGuide() {
    const dialog = $('#install-guide-dialog');
    if (!dialog) return;
    const urlField = $('#install-guide-url');
    if (urlField) urlField.textContent = location.origin + location.pathname;
    const settingsDialog = $('#settings-dialog');
    if (settingsDialog?.open) settingsDialog.close();
    dialog.showModal();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        // Ignore registration errors in restricted browser contexts.
      });
    });
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    updateInstallUI();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    updateInstallUI();
    showToast('My Space 앱이 홈 화면에 설치되었습니다.');
  });

  const media = window.matchMedia?.('(display-mode: standalone)');
  media?.addEventListener?.('change', updateInstallUI);

  document.addEventListener('DOMContentLoaded', () => {
    $('#install-app-btn')?.addEventListener('click', handleInstallClick);
    $('#install-app-settings')?.addEventListener('click', handleInstallClick);
    $('#close-install-guide')?.addEventListener('click', () => $('#install-guide-dialog')?.close());
    $('#done-install-guide')?.addEventListener('click', () => $('#install-guide-dialog')?.close());
    $('#copy-app-url')?.addEventListener('click', async () => {
      const target = location.origin + location.pathname;
      try {
        await navigator.clipboard.writeText(target);
        showToast('대시보드 주소를 복사했습니다.');
      } catch {
        showToast('주소창의 URL을 직접 복사해 주세요.');
      }
    });
    updateInstallUI();
  });

  registerServiceWorker();
})();
