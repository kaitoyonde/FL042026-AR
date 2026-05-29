/* app.js - WebAR Chicken Tracker Interactive Controller */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const welcomeScreen = document.getElementById('welcome-screen');
  const loadingScreen = document.getElementById('loading-screen');
  const startBtn = document.getElementById('start-btn');
  const hudHeader = document.getElementById('hud-header');
  const hudFooter = document.getElementById('hud-footer');
  const scanningContainer = document.getElementById('scanning-container');
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const helpBtn = document.getElementById('help-btn');
  const helpModal = document.getElementById('help-modal');
  const closeHelpBtn = document.getElementById('close-help-btn');
  const loadingBar = document.getElementById('loading-bar');
  const loadingTextEl = document.getElementById('loading-text-el');
  const lockBtn = document.getElementById('lock-btn');
  const statusBadge = document.querySelector('.hud-status-badge');
  const chickenStatus = document.getElementById('chicken-status');

  // A-Frame Elements
  const sceneEl = document.querySelector('a-scene');
  const targetEl = document.querySelector('[mindar-image-target]');
  const chickenModel = document.getElementById('chicken-model');
  const cameraEl = document.getElementById('ar-camera');

  // App State
  let firstAnimName = '';
  let modelLoaded = false;
  let targetFound = false;
  let isLocked = false;

  // Initialize progress bar simulation for asset loading
  let loadProgress = 0;
  const progressInterval = setInterval(() => {
    if (loadProgress < 85) {
      loadProgress += Math.floor(Math.random() * 15) + 5;
      if (loadProgress > 85) loadProgress = 85;
      updateLoadingProgress(loadProgress);
    }
  }, 150);

  function updateLoadingProgress(val) {
    loadingBar.style.width = `${val}%`;
    if (val >= 100) {
      loadingTextEl.textContent = 'Ready!';
      setTimeout(() => {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
          loadingScreen.style.display = 'none';
        }, 300);
      }, 500);
    } else if (val > 80) {
      loadingTextEl.textContent = 'Spawning Chicken...';
    } else if (val > 40) {
      loadingTextEl.textContent = 'Decoding Targets...';
    } else {
      loadingTextEl.textContent = 'Loading Assets...';
    }
  }

  // Model load event
  chickenModel.addEventListener('model-loaded', (e) => {
    modelLoaded = true;
    clearInterval(progressInterval);
    updateLoadingProgress(100);

    // Get the first embedded animation from the GLB
    const model = e.detail.model;
    if (model && model.animations && model.animations.length > 0) {
      firstAnimName = model.animations[0].name;
      console.log('Detected animation:', firstAnimName);
      
      // Explicitly set animation mixer to play this clip
      chickenModel.setAttribute('animation-mixer', {
        clip: firstAnimName,
        timeScale: 1,
        loop: 'repeat'
      });
      chickenStatus.textContent = 'Ready to Scan';
    } else {
      console.warn('No animations found in GLTF model');
      chickenStatus.textContent = 'Ready (Static)';
    }
  });

  // Handle Model Load Error
  chickenModel.addEventListener('model-error', (e) => {
    console.error('Error loading 3D Chicken model:', e);
    clearInterval(progressInterval);
    loadingTextEl.textContent = 'Error loading 3D assets';
    loadingBar.style.background = '#ff3b30';
  });

  // Helper to request fullscreen on user action
  function requestFullscreen() {
    const doc = document.documentElement;
    try {
      if (doc.requestFullscreen) {
        doc.requestFullscreen();
      } else if (doc.webkitRequestFullscreen) { /* Safari */
        doc.webkitRequestFullscreen();
      } else if (doc.msRequestFullscreen) { /* IE11 */
        doc.msRequestFullscreen();
      }
    } catch (err) {
      console.warn("Fullscreen request failed or was blocked:", err);
    }
  }

  // Safe AR Starter
  function startAR() {
    const arSystem = sceneEl.systems["mindar-image-system"];
    if (arSystem) {
      console.log('Starting MindAR Image System...');
      arSystem.start();
    } else {
      console.error('MindAR image system not bound yet, retrying in 200ms...');
      setTimeout(startAR, 200);
    }
  }

  // Welcome Screen -> Start Camera & AR
  startBtn.addEventListener('click', () => {
    // Go Fullscreen (critical for mobile immersion)
    requestFullscreen();

    // Hide welcome overlay with fade
    welcomeScreen.classList.add('hidden');
    
    // Show UI Head-up Displays
    hudHeader.classList.add('visible');
    hudFooter.classList.add('visible');
    scanningContainer.classList.add('visible');

    // Safe launch of AR Tracking
    if (sceneEl.hasLoaded) {
      startAR();
    } else {
      sceneEl.addEventListener('loaded', startAR);
    }
  });

  // Track AR Lifecycles for robust mobile debugging
  sceneEl.addEventListener("arReady", () => {
    console.log("MindAR System successfully started!");
  });

  sceneEl.addEventListener("arError", (e) => {
    console.error("MindAR initialization failed:", e);
    // Explain the secure HTTPS requirement and camera permissions clearly on mobile
    alert("Camera failed to start!\n\nTo view in AR, you MUST:\n1. Open the secure HTTPS ngrok link (not http).\n2. Grant camera permissions when prompted.\n3. Make sure no other apps are using the camera.");
  });

  // Track event: Target Found
  targetEl.addEventListener('targetFound', () => {
    targetFound = true;
    console.log('Image target found!');
    
    // Enable lock button if we are not currently locked
    if (!isLocked) {
      lockBtn.removeAttribute('disabled');
      chickenStatus.textContent = 'Animating';
    }
    
    // Update HUD Status Badge
    statusDot.classList.add('active');
    statusText.textContent = 'ACTIVE';
    
    // Animate Reticle to transparent mode
    scanningContainer.classList.add('tracking');
  });

  // Track event: Target Lost
  targetEl.addEventListener('targetLost', () => {
    targetFound = false;
    console.log('Image target lost');
    
    if (!isLocked) {
      lockBtn.setAttribute('disabled', 'true');
      chickenStatus.textContent = 'Searching...';
      
      // Update HUD Status Badge
      statusDot.classList.remove('active');
      statusText.textContent = 'SCANNING';
      
      // Return Reticle to scanning mode
      scanningContainer.classList.remove('tracking');
    }
  });

  // World Lock / Gyroscope Navigation Toggle Handler
  lockBtn.addEventListener('click', () => {
    const arSystem = sceneEl.systems["mindar-image-system"];
    
    if (!isLocked) {
      // --- LOCK IN SPACE (FREEZE) ---
      isLocked = true;
      console.log('World Lock Activated');
      
      // 1. Pause MindAR tracking loop, keep camera active
      arSystem.pause(true);
      
      // 2. Enable Camera Look Controls (Gyroscope + touch navigation)
      cameraEl.setAttribute('look-controls', 'enabled: true; magicWindowTrackingEnabled: true;');
      
      // 3. UI Styling transitions
      lockBtn.classList.add('locked');
      lockBtn.innerHTML = '🔓';
      lockBtn.title = 'Unlock tracking';
      
      statusBadge.classList.add('locked');
      statusDot.classList.remove('active');
      statusDot.classList.add('locked');
      statusText.textContent = 'ANCHORED';
      chickenStatus.textContent = 'Anchored';
      
      // Hide scanner reticle since we are not scanning anymore
      scanningContainer.classList.remove('visible');
      
    } else {
      // --- UNLOCK & RESCAN ---
      isLocked = false;
      console.log('World Lock Deactivated');
      
      // 1. Unpause MindAR tracking loop
      arSystem.unpause();
      
      // 2. Disable camera look controls and reset orientation to 0
      cameraEl.removeAttribute('look-controls');
      cameraEl.setAttribute('rotation', '0 0 0');
      cameraEl.setAttribute('look-controls', 'enabled: false');
      
      // 3. UI styling transitions
      lockBtn.classList.remove('locked');
      lockBtn.innerHTML = '🔒';
      lockBtn.title = 'Lock in Room';
      
      statusBadge.classList.remove('locked');
      statusDot.classList.remove('locked');
      
      // Restore scanner reticle visibility
      scanningContainer.classList.add('visible');
      
      // Reset position/rotations
      chickenModel.setAttribute('position', '0 0 0');
      chickenModel.setAttribute('rotation', '0 0 0');
      
      // Evaluate actual status
      if (targetFound) {
        statusDot.classList.add('active');
        statusText.textContent = 'ACTIVE';
        scanningContainer.classList.add('tracking');
        chickenStatus.textContent = 'Animating';
      } else {
        statusDot.classList.remove('active');
        statusText.textContent = 'SCANNING';
        scanningContainer.classList.remove('tracking');
        chickenStatus.textContent = 'Searching...';
        lockBtn.setAttribute('disabled', 'true');
      }
    }
  });

  // Help Modal Toggle
  helpBtn.addEventListener('click', () => {
    helpModal.classList.add('visible');
  });

  closeHelpBtn.addEventListener('click', () => {
    helpModal.classList.remove('visible');
  });

  // Close help modal on tapping background scrim
  helpModal.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      helpModal.classList.remove('visible');
    }
  });
});
