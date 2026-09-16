/**
 * Client-Side Device Fingerprint & Bot Telemetry Engine
 *
 * Gathers high-entropy hardware and rendering signals completely on the client,
 * evaluating bot heuristics (automated drivers, headless flags, execution timing)
 * and generating a cryptographically secure SHA-256 device identifier without
 * tracking personal data or setting invasive third-party tracking cookies.
 */

export interface DeviceFingerprintResult {
  fingerprint: string;
  botScore: number; // 0.0 (clean human) to 1.0 (detected bot)
  telemetry: {
    canvasHash: string;
    audioHash: string;
    screenResolution: string;
    colorDepth: number;
    pixelRatio: number;
    hardwareConcurrency: number;
    deviceMemory?: number;
    timezone: string;
    language: string;
    languages: string[];
    platform: string;
    touchSupport: boolean;
    maxTouchPoints: number;
    webglVendor?: string;
    webglRenderer?: string;
    isWebdriver: boolean;
    headlessScore: number;
    generationTimeMs: number;
  };
}

/**
 * Computes a SHA-256 digest hex string from raw text using Web Crypto API.
 */
export async function sha256(message: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    // Fallback simple 32-bit hash if subtle crypto is unavailable in rare environments
    let hash = 0;
    for (let i = 0; i < message.length; i++) {
      const char = message.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(16, "0");
  }

  const msgUint8 = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Offscreen Canvas Fingerprint
 * Draws intricate curves, gradients, and typography that vary subtly
 * across GPU architectures, subpixel antialiasing filters, and OS rasterizers.
 */
function getCanvasFingerprint(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "canvas_unsupported";

    // Text with winding rule
    ctx.textBaseline = "top";
    ctx.font = "14px 'Arial', 'Helvetica', sans-serif";
    ctx.fillStyle = "#f60";
    ctx.fillRect(125, 1, 62, 20);

    ctx.fillStyle = "#069";
    ctx.fillText("CafeOS Ethiopian Digital QR Menu ☕ 🍽️", 2, 15);
    ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
    ctx.fillText("Tibs & Kitfo Authentic Experience", 4, 35);

    // Geometric composite curves & gradients
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "rgba(255, 0, 128, 0.5)");
    gradient.addColorStop(1, "rgba(0, 255, 128, 0.5)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(50, 45, 12, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fill();

    return canvas.toDataURL().slice(-64);
  } catch {
    return "canvas_error";
  }
}

/**
 * Web Audio Context Fingerprint
 * Generates an audio oscillator passed through a dynamics compressor.
 * Hardware DSPs and floating-point audio engines produce distinct sample variations.
 */
async function getAudioFingerprint(): Promise<string> {
  try {
    const AudioCtx =
      window.OfflineAudioContext ||
      (window as any).webkitOfflineAudioContext;
    if (!AudioCtx) return "audio_unsupported";

    const context = new AudioCtx(1, 44100, 44100);
    const oscillator = context.createOscillator();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(10000, context.currentTime);

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-50, context.currentTime);
    compressor.knee.setValueAtTime(40, context.currentTime);
    compressor.ratio.setValueAtTime(12, context.currentTime);
    compressor.attack.setValueAtTime(0, context.currentTime);
    compressor.release.setValueAtTime(0.25, context.currentTime);

    oscillator.connect(compressor);
    compressor.connect(context.destination);
    oscillator.start(0);

    const renderedBuffer = await context.startRendering();
    const channelData = renderedBuffer.getChannelData(0);

    let sum = 0;
    for (let i = 4500; i < 5000; i++) {
      sum += Math.abs(channelData[i] || 0);
    }
    return sum.toFixed(8);
  } catch {
    return "audio_error";
  }
}

/**
 * WebGL GPU Vendor & Renderer Strings
 */
function getWebGLInfo(): { vendor?: string; renderer?: string } {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return {};

    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (!debugInfo) return {};

    return {
      vendor: gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || undefined,
      renderer: gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Evaluates bot indicators and headless browser heuristics
 */
function evaluateBotHeuristics(): {
  isWebdriver: boolean;
  headlessScore: number;
} {
  let headlessScore = 0;

  // 1. Explicit automation flag
  const isWebdriver = Boolean(navigator.webdriver);
  if (isWebdriver) headlessScore += 0.8;

  // 2. Headless Chrome artifacts
  if (typeof window !== "undefined") {
    // Missing Chrome plugins in desktop Chrome
    const isChrome = /Chrome/.test(navigator.userAgent) && !/Edge|OPR/.test(navigator.userAgent);
    if (isChrome && (!navigator.plugins || navigator.plugins.length === 0)) {
      headlessScore += 0.4;
    }

    // Phantom / Selenium globals
    const globals = window as any;
    if (
      globals.__nightmare ||
      globals.callPhantom ||
      globals._phantom ||
      globals.__selenium_evaluate ||
      globals.domAutomation ||
      globals.domAutomationController
    ) {
      headlessScore += 0.9;
    }

    // Zero dimension screen
    if (window.screen.width === 0 || window.screen.height === 0) {
      headlessScore += 0.7;
    }
  }

  return {
    isWebdriver,
    headlessScore: Math.min(1.0, headlessScore),
  };
}

/**
 * Generates the complete Device Fingerprint and Bot Telemetry report.
 */
export async function generateDeviceFingerprint(): Promise<DeviceFingerprintResult> {
  const startTime = performance.now();

  const canvasHash = getCanvasFingerprint();
  const audioHash = await getAudioFingerprint();
  const webgl = getWebGLInfo();
  const botChecks = evaluateBotHeuristics();

  const screenResolution = `${window.screen?.width || 0}x${window.screen?.height || 0}`;
  const colorDepth = window.screen?.colorDepth || 0;
  const pixelRatio = window.devicePixelRatio || 1;
  const hardwareConcurrency = navigator.hardwareConcurrency || 1;
  const deviceMemory = (navigator as any).deviceMemory || undefined;
  const timezone =
    Intl?.DateTimeFormat()?.resolvedOptions()?.timeZone || "UTC";
  const language = navigator.language || "en";
  const languages = Array.from(navigator.languages || [language]);
  const platform = navigator.platform || "unknown";
  const touchSupport =
    "ontouchstart" in window ||
    navigator.maxTouchPoints > 0 ||
    (navigator as any).msMaxTouchPoints > 0;
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  const generationTimeMs = Math.round(performance.now() - startTime);

  // Combine stable hardware entropy features for unique device hash
  const entropyPayload = [
    canvasHash,
    audioHash,
    screenResolution,
    colorDepth,
    pixelRatio,
    hardwareConcurrency,
    deviceMemory,
    timezone,
    language,
    platform,
    touchSupport,
    webgl.vendor || "",
    webgl.renderer || "",
  ].join("|");

  const fingerprint = await sha256(entropyPayload);

  // Derive final bot confidence score (0.0 to 1.0)
  let botScore = botChecks.headlessScore;
  if (botChecks.isWebdriver) botScore = Math.max(botScore, 0.9);

  return {
    fingerprint,
    botScore,
    telemetry: {
      canvasHash,
      audioHash,
      screenResolution,
      colorDepth,
      pixelRatio,
      hardwareConcurrency,
      deviceMemory,
      timezone,
      language,
      languages,
      platform,
      touchSupport,
      maxTouchPoints,
      webglVendor: webgl.vendor,
      webglRenderer: webgl.renderer,
      isWebdriver: botChecks.isWebdriver,
      headlessScore: botChecks.headlessScore,
      generationTimeMs,
    },
  };
}
