/* ============================================================================
   PulmoScan AI - Web page
   Handles file uploads, analysis, navigation, and results display
   ============================================================================ */

// Store report data for PDF generation
let reportData = null;

/* ============================================================================
   FILE HANDLING
   ============================================================================ */

/**
 * Handle file selection and preview
 */
function handleFileSelect(inputId) {
  const input = document.getElementById(inputId);
  const previewContainer = document.getElementById("preview-" + inputId);
  const analyzeBtn = document.getElementById("analyzeBtn1");

  if (!input || !previewContainer) return;

  // Clear preview if no file
  if (!input.files || !input.files[0]) {
    resetPreview(previewContainer);
    if (analyzeBtn) analyzeBtn.disabled = true;
    return;
  }

  const file = input.files[0];

  // Validate file type
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (!validTypes.includes(file.type.toLowerCase())) {
    alert("Please select a valid image file (JPEG, JPG, or PNG).");
    input.value = "";
    resetPreview(previewContainer);
    if (analyzeBtn) analyzeBtn.disabled = true;
    return;
  }

  // Validate file size < 10MB
  if (file.size > 10 * 1024 * 1024) {
    alert("File size must be less than 10MB.");
    input.value = "";
    resetPreview(previewContainer);
    if (analyzeBtn) analyzeBtn.disabled = true;
    return;
  }

  // Show preview
  const reader = new FileReader();
  reader.onload = (e) => {
    previewContainer.innerHTML = `<img src="${e.target.result}" alt="${escapeHtml(file.name)}" style="max-width: 100%; max-height: 400px; object-fit: contain;" />`;
    previewContainer.classList.add("has-image");
    if (analyzeBtn) analyzeBtn.disabled = false;
  };

  reader.onerror = () => {
    alert("Error reading file. Please try again.");
    resetPreview(previewContainer);
    if (analyzeBtn) analyzeBtn.disabled = true;
  };

  reader.readAsDataURL(file);
}

/**
 * Reset preview area
 */
function resetPreview(previewContainer) {
  previewContainer.innerHTML = `
    <div class="upload-placeholder">
      <svg width="64" height="64" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="17 8 12 3 7 8"/>
        <line x1="12" y1="3" x2="12" y2="15"/>
      </svg>
      <p class="upload-text">Click to upload X-ray image</p>
      <p class="upload-hint">PNG, JPG up to 10MB</p>
    </div>
  `;
  previewContainer.classList.remove("has-image");
}

/* ============================================================================
   ANALYSIS
   ============================================================================ */

async function analyzeScan(inputId) {
  const input = document.getElementById(inputId);
  const resultBox = document.getElementById("result1");

  if (!input || !resultBox) return;

  if (!input.files || !input.files[0]) {
    alert("Please select an X-ray image first.");
    return;
  }

  const file = input.files[0];

  // Show loading animation; an earlier result must not end up in a new report
  reportData = null;
  showLoading(resultBox);
  resultBox.classList.add("active");

  try {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/predict", { method: "POST", body: formData });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(data.detail || "The analysis failed, so no result can be given.");
    }

    displayResults(data, resultBox);
    reportData = { ...data, filename: file.name };

  } catch (err) {
    console.error("Analysis error:", err);
    showError(resultBox, err.message || "An unexpected error occurred", inputId);
  }
}

/* Loading UI */
function showLoading(resultBox) {
  resultBox.innerHTML = `
    <div class="card">
      <div class="loading">
        <div class="spinner"></div>
        <p>Analyzing X-ray image, please wait...</p>
      </div>
    </div>
  `;
}

/* Error UI */
function showError(resultBox, message, inputId) {
  resultBox.innerHTML = `
    <div class="card">
      <div class="error-box">
        <h3>⚠️ Analysis Failed</h3>
        <p>${escapeHtml(message)}</p>
        <button class="retry-btn" onclick="analyzeScan('${inputId}')">
          Retry Analysis
        </button>
      </div>
    </div>
  `;
}

/* ============================================================================
   RESULTS RENDERING
   ============================================================================ */

function displayResults(data, resultBox) {
  const isPositive = data.raw_label === "TB_POSITIVE";
  const statusIcon = isPositive ? "⚠️" : "ℹ️";
  const statusText = isPositive ? "Flagged as Possible TB" : "Not Flagged for TB";
  const advice = data.precautionary_advice || {};

  let html = `
    <div class="card">
      <div class="prediction-header ${isPositive ? "status-positive" : "status-negative"}">
        <div class="status-icon">${statusIcon}</div>
        <h3>${statusText}</h3>
        <div class="confidence">Model's TB probability: <strong>${(data.probability * 100).toFixed(1)}%</strong></div>
      </div>
  `;

  // Recommendations section for both positive and negative cases
  html += `
    <div class="precaution-section">
      <h4>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        What This Means
      </h4>
      <p class="precaution-recommendation">${escapeHtml(advice.recommendation || "")}</p>
      <div class="precaution-list">
        <h5>General Advice:</h5>
        <ul>
          ${(advice.precautions || []).map((p) => `<li>✓ ${escapeHtml(p)}</li>`).join("")}
        </ul>
      </div>
    </div>
  `;

  // Heatmap section
  if (data.heatmap_url) {
    html += `
      <div class="heatmap-section">
        <h4>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            <polyline points="7.5 4.21 12 6.81 16.5 4.21"/>
            <polyline points="7.5 19.79 7.5 14.6 3 12"/>
            <polyline points="21 12 16.5 14.6 16.5 19.79"/>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
            <line x1="12" y1="22.08" x2="12" y2="12"/>
          </svg>
          Where the Model Looked
        </h4>
        <p class="heatmap-description">
          Red and yellow areas influenced the model's result most; blue areas influenced it least. The heatmap shows where the model looked, not where disease is.
        </p>
        <div style="max-width: 600px; margin: 1rem auto;">
          <img src="${data.heatmap_url}" alt="Grad-CAM heatmap over the uploaded image" class="heatmap-image" style="width: 100%; max-height: 500px; object-fit: contain; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);" />
        </div>
      </div>
    `;
  }

  html += `</div>`;
  resultBox.innerHTML = html;
}

/* ============================================================================
   PDF REPORT
   ============================================================================ */

async function downloadReport() {
  if (!reportData) {
    alert("Please analyze an X-ray first to generate a report.");
    return;
  }

  try {
    // Show loading state
    const downloadReportBtn = document.getElementById("downloadReportBtn");
    const originalText = downloadReportBtn.textContent;
    downloadReportBtn.textContent = "Generating PDF...";
    downloadReportBtn.disabled = true;

    // Severity is left out: it is only the same probability on another scale
    const response = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...reportData,
        severity_score: null,
        severity_category: null,
        notes: `Image file: ${escapeHtml(reportData.filename)}`
      })
    });
    const report = await response.json().catch(() => ({}));

    if (!response.ok || !report.success) {
      throw new Error(report.detail || "Report generation failed");
    }

    const link = document.createElement("a");
    link.href = report.pdf_url;
    link.download = report.pdf_filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    // Reset button state
    downloadReportBtn.textContent = originalText;
    downloadReportBtn.disabled = false;

  } catch (error) {
    console.error("Report generation failed:", error);
    alert("Failed to generate report. Please try again.");

    // Reset button state
    const downloadReportBtn = document.getElementById("downloadReportBtn");
    downloadReportBtn.textContent = "Download Report";
    downloadReportBtn.disabled = false;
  }
}

/* ============================================================================
   UTILITIES
   ============================================================================ */

function clearAll() {
  if (!confirm("Are you sure you want to clear all scans and results?")) {
    return;
  }

  // Clear file inputs
  document.querySelectorAll("input[type='file']").forEach((input) => {
    input.value = "";
  });

  // Reset preview containers
  document.querySelectorAll(".preview-container").forEach((container) => {
    resetPreview(container);
  });

  // Clear result boxes
  document.querySelectorAll(".result-box").forEach((box) => {
    box.innerHTML = "";
    box.classList.remove("active");
  });

  // Disable analyze buttons
  const analyzeBtn = document.getElementById("analyzeBtn1");
  if (analyzeBtn) analyzeBtn.disabled = true;

  // Clear report data
  reportData = null;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ============================================================================
   NAVIGATION
   ============================================================================ */

function setActiveNav(event) {
  if (event && event.preventDefault) {
    event.preventDefault();
  }

  const target = event ? event.target : null;

  // Update active nav link
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.remove("active");
  });

  if (target) {
    target.classList.add("active");
  }

  // Smooth scroll to section
  if (target && target.getAttribute("href")) {
    const href = target.getAttribute("href");
    if (href.startsWith("#")) {
      const id = href.substring(1);
      const section = document.getElementById(id);

      if (section) {
        section.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    }
  }
}

/* ============================================================================
   UPLOAD ZONE CLICK HANDLING
   ============================================================================ */

function setupUploadZones() {
  const uploadZones = document.querySelectorAll(".upload-zone");

  uploadZones.forEach((zone) => {
    const zoneId = zone.getAttribute("id");
    const inputNumber = zoneId.replace("uploadZone", "");
    const inputId = `fileInput${inputNumber}`;
    const fileInput = document.getElementById(inputId);

    if (!fileInput) return;

    // Click to upload
    zone.addEventListener("click", (e) => {
      // Don't trigger if clicking on the file input itself
      if (e.target !== fileInput) {
        fileInput.click();
      }
    });

    // Drag and drop support
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.stopPropagation();
      zone.style.borderColor = "var(--primary, #0066cc)";
      zone.style.background = "var(--primary-light, #e6f2ff)";
    });

    zone.addEventListener("dragleave", (e) => {
      e.preventDefault();
      e.stopPropagation();
      zone.style.borderColor = "";
      zone.style.background = "";
    });

    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      e.stopPropagation();
      zone.style.borderColor = "";
      zone.style.background = "";

      if (e.dataTransfer.files.length > 0) {
        fileInput.files = e.dataTransfer.files;
        handleFileSelect(inputId);
      }
    });
  });
}

/* ============================================================================
   INITIALIZATION
   ============================================================================ */

document.addEventListener("DOMContentLoaded", () => {
  console.log("PulmoScan AI Ready");

  // Setup file inputs
  const fileInput1 = document.getElementById("fileInput1");

  if (fileInput1) {
    fileInput1.addEventListener("change", () => handleFileSelect("fileInput1"));
  }

  // Setup analyze buttons
  const analyzeBtn1 = document.getElementById("analyzeBtn1");

  if (analyzeBtn1) {
    analyzeBtn1.addEventListener("click", () => analyzeScan("fileInput1"));
  }

  // Setup action buttons
  const clearAllBtn = document.getElementById("clearAllBtn");
  const downloadReportBtn = document.getElementById("downloadReportBtn");

  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", clearAll);
  }

  if (downloadReportBtn) {
    downloadReportBtn.addEventListener("click", downloadReport);
  }

  // Setup navigation
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", setActiveNav);
  });

  // Setup upload zones
  setupUploadZones();

  // Set initial active nav based on URL hash or default to home
  const hash = window.location.hash || "#home";
  const activeLink = document.querySelector(`.nav-link[href="${hash}"]`);
  if (activeLink) {
    activeLink.click();
  }

  // Handle hash changes
  window.addEventListener("hashchange", () => {
    const newHash = window.location.hash || "#home";
    const newActiveLink = document.querySelector(`.nav-link[href="${newHash}"]`);
    if (newActiveLink) {
      setActiveNav({ target: newActiveLink, preventDefault: () => {} });
    }
  });
});

// Expose functions globally for inline event handlers
window.setActiveNav = setActiveNav;
window.analyzeScan = analyzeScan;
window.handleFileSelect = handleFileSelect;
window.clearAll = clearAll;
window.downloadReport = downloadReport;