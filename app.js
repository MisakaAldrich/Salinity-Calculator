const elements = {
  conversionMode: document.getElementById("conversionMode"),
  sgField: document.getElementById("sgField"),
  salinityField: document.getElementById("salinityField"),
  specificGravity: document.getElementById("specificGravity"),
  salinityInput: document.getElementById("salinityInput"),
  sampleTemperature: document.getElementById("sampleTemperature"),
  referenceTemperaturePreset: document.getElementById("referenceTemperaturePreset"),
  referenceTemperatureCustom: document.getElementById("referenceTemperatureCustom"),
  useCalibrationReport: document.getElementById("useCalibrationReport"),
  manageReportPanel: document.getElementById("manageReportPanel"),
  reportStatusText: document.getElementById("reportStatusText"),
  reportPanel: document.getElementById("reportPanel"),
  reportBackdrop: document.getElementById("reportBackdrop"),
  reportPanelShell: document.getElementById("reportPanelShell"),
  reportPanelToggle: document.getElementById("reportPanelToggle"),
  closeReportPanelButton: document.getElementById("closeReportPanelButton"),
  calibrationRows: document.getElementById("calibrationRows"),
  addCalibrationRow: document.getElementById("addCalibrationRow"),
  removeCalibrationRow: document.getElementById("removeCalibrationRow"),
  exportCalibrationReport: document.getElementById("exportCalibrationReport"),
  importCalibrationReport: document.getElementById("importCalibrationReport"),
  importCalibrationFile: document.getElementById("importCalibrationFile"),
  reportNote: document.getElementById("reportNote"),
  conversionPrimary: document.getElementById("conversionPrimary"),
  conversionSecondary: document.getElementById("conversionSecondary"),
  correctedSpecificGravityLabel: document.getElementById("correctedSpecificGravityLabel"),
  correctedSpecificGravity: document.getElementById("correctedSpecificGravity"),
  correctedSpecificGravityDescription: document.getElementById("correctedSpecificGravityDescription"),
  sampleDensity: document.getElementById("sampleDensity"),
  conversionNote: document.getElementById("conversionNote"),
  volumeUnit: document.getElementById("volumeUnit"),
  tankVolume: document.getElementById("tankVolume"),
  currentSalinity: document.getElementById("currentSalinity"),
  targetSalinity: document.getElementById("targetSalinity"),
  adjustmentMode: document.getElementById("adjustmentMode"),
  adjustmentSalinityField: document.getElementById("adjustmentSalinityField"),
  adjustmentSalinity: document.getElementById("adjustmentSalinity"),
  adjustmentSalinityLabel: document.getElementById("adjustmentSalinityLabel"),
  adjustmentHint: document.getElementById("adjustmentHint"),
  volumeHint: document.getElementById("volumeHint"),
  adjustmentAmount: document.getElementById("adjustmentAmount"),
  adjustmentSummary: document.getElementById("adjustmentSummary"),
  finalVolume: document.getElementById("finalVolume"),
  finalVolumeText: document.getElementById("finalVolumeText"),
  adjustmentNote: document.getElementById("adjustmentNote"),
};

const teos = new TEOS10_gsw_oceanographic_toolbox();

const DEFAULT_REFERENCE_TEMPERATURE = {
  "sg-to-salinity": "17.5",
  "salinity-to-sg": "25",
};

const CALIBRATION_STORAGE_KEY = "salinity-calculator-calibration-report";

let lastConversionMode = null;
let isReportPanelOpen = false;
let hasAutoOpenedReportPanel = false;

function referenceSalinityFromDisplay(salinityPpt) {
  return teos.gsw_sr_from_sp(salinityPpt);
}

function teosDensityFromSalinity(salinityPpt, tempC) {
  const referenceSalinity = referenceSalinityFromDisplay(salinityPpt);
  return teos.gsw_rho_t_exact(referenceSalinity, tempC, 0);
}

function teosPureWaterDensity(tempC) {
  return teos.gsw_rho_t_exact(0, tempC, 0);
}

function sgFromSalinity(salinityPpt, sampleTempC, referenceTempC) {
  return teosDensityFromSalinity(salinityPpt, sampleTempC) / teosPureWaterDensity(referenceTempC);
}

function salinityFromSg(specificGravity, sampleTempC, referenceTempC) {
  const targetDensity = specificGravity * teosPureWaterDensity(referenceTempC);
  let low = 0;
  let high = 60;

  if (targetDensity <= teosPureWaterDensity(sampleTempC)) {
    return 0;
  }

  while (teosDensityFromSalinity(high, sampleTempC) < targetDensity && high < 120) {
    high += 10;
  }

  for (let i = 0; i < 50; i += 1) {
    const mid = (low + high) / 2;
    const density = teosDensityFromSalinity(mid, sampleTempC);
    if (density < targetDensity) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
}

function parseNumber(input) {
  const value = Number.parseFloat(input.value);
  return Number.isFinite(value) ? value : NaN;
}

function formatNumber(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "--";
}

function formatTemperature(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

function getReferenceTemperature() {
  if (elements.referenceTemperaturePreset.value === "custom") {
    return parseNumber(elements.referenceTemperatureCustom);
  }

  return Number.parseFloat(elements.referenceTemperaturePreset.value);
}

function updateReferenceTemperatureUI() {
  const isCustom = elements.referenceTemperaturePreset.value === "custom";
  elements.referenceTemperatureCustom.classList.toggle("hidden", !isCustom);
}

function updateReportPanelVisibility() {
  const isEnabled = elements.useCalibrationReport.checked;
  elements.reportPanel.classList.toggle("hidden", !isReportPanelOpen);
  elements.reportPanel.setAttribute("aria-hidden", isReportPanelOpen ? "false" : "true");
  elements.reportPanelToggle.checked = isEnabled;
  elements.manageReportPanel.disabled = !isEnabled;
  document.body.classList.toggle("report-modal-open", isReportPanelOpen);
}

function updateReportStatusText() {
  if (!elements.useCalibrationReport.checked) {
    elements.reportStatusText.textContent = "未启用。仅用于“比重 → 盐度”。";
    return;
  }

  elements.reportStatusText.textContent = isReportPanelOpen
    ? "已启用，正在编辑。"
    : "已启用，浮层已关闭。";
}

function openReportPanel() {
  if (!elements.useCalibrationReport.checked) {
    return;
  }

  isReportPanelOpen = true;
  updateReportPanelVisibility();
  updateReportStatusText();
}

function closeReportPanel() {
  isReportPanelOpen = false;
  updateReportPanelVisibility();
  updateReportStatusText();
}

function setCalibrationEnabled(enabled, options = {}) {
  const { openPanel = false } = options;
  elements.useCalibrationReport.checked = enabled;
  if (!enabled) {
    isReportPanelOpen = false;
  } else if (openPanel) {
    isReportPanelOpen = true;
  }
  updateAll();
  saveCalibrationReportState();
}

function handleOutsideReportPanelPointerDown(event) {
  if (!isReportPanelOpen) {
    return;
  }

  if (elements.reportPanelShell.contains(event.target)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  closeReportPanel();
}

function getCalibrationTable() {
  const rows = [...elements.calibrationRows.querySelectorAll("tr")];
  return rows
    .map((row) => {
      const nominal = Number.parseFloat(row.querySelector(".nominal").value);
      const correction = Number.parseFloat(row.querySelector(".correction").value);
      const uncertainty = Number.parseFloat(row.querySelector(".uncertainty").value);
      return { nominal, correction, uncertainty };
    })
    .filter((row) => Number.isFinite(row.nominal) && Number.isFinite(row.correction))
    .sort((a, b) => a.nominal - b.nominal);
}

function interpolateCalibration(sg, table) {
  if (table.length === 0) {
    return null;
  }

  if (table.length === 1) {
    const row = table[0];
    return {
      correction: row.correction,
      uncertainty: Number.isFinite(row.uncertainty) ? row.uncertainty : NaN,
      source: "single",
    };
  }

  if (sg <= table[0].nominal) {
    return {
      correction: table[0].correction,
      uncertainty: Number.isFinite(table[0].uncertainty) ? table[0].uncertainty : NaN,
      source: "low-end",
    };
  }

  const last = table[table.length - 1];
  if (sg >= last.nominal) {
    return {
      correction: last.correction,
      uncertainty: Number.isFinite(last.uncertainty) ? last.uncertainty : NaN,
      source: "high-end",
    };
  }

  for (let index = 0; index < table.length - 1; index += 1) {
    const left = table[index];
    const right = table[index + 1];
    if (sg >= left.nominal && sg <= right.nominal) {
      const ratio = (sg - left.nominal) / (right.nominal - left.nominal);
      const uncertaintyLeft = Number.isFinite(left.uncertainty) ? left.uncertainty : NaN;
      const uncertaintyRight = Number.isFinite(right.uncertainty) ? right.uncertainty : NaN;
      const uncertainty =
        Number.isFinite(uncertaintyLeft) && Number.isFinite(uncertaintyRight)
          ? uncertaintyLeft + (uncertaintyRight - uncertaintyLeft) * ratio
          : NaN;

      return {
        correction: left.correction + (right.correction - left.correction) * ratio,
        uncertainty,
        source: "interpolated",
      };
    }
  }

  return null;
}

function setConversionError(message) {
  elements.conversionPrimary.textContent = "输入无效";
  elements.conversionSecondary.textContent = message;
  elements.correctedSpecificGravity.textContent = "--";
  elements.correctedSpecificGravityLabel.textContent = "校正后比重";
  elements.correctedSpecificGravityDescription.textContent = "请检查输入条件。";
  elements.sampleDensity.textContent = "--";
  elements.conversionNote.textContent = "请检查输入范围后重试。";
}

function updateConversionMode() {
  const mode = elements.conversionMode.value;
  const isSgToSalinity = mode === "sg-to-salinity";
  elements.sgField.classList.toggle("hidden", !isSgToSalinity);
  elements.salinityField.classList.toggle("hidden", isSgToSalinity);
  elements.reportNote.textContent = isSgToSalinity
    ? "提示：报告修正当前会按测得比重做线性插值；落在表格范围内时插值，超出范围时使用最接近端点的修正值。"
    : "提示：报告修正主要用于“比重 → 盐度”。切到“盐度 → 比重”时，表格保留但不参与当前计算。";

  const defaultReference = DEFAULT_REFERENCE_TEMPERATURE[mode];
  if (lastConversionMode !== mode && elements.referenceTemperaturePreset.value !== defaultReference) {
    elements.referenceTemperaturePreset.value = defaultReference;
  }

  lastConversionMode = mode;
  updateReferenceTemperatureUI();
  updateReportPanelVisibility();
  updateReportStatusText();
}

function updateConversion() {
  updateConversionMode();

  const sampleTemp = parseNumber(elements.sampleTemperature);
  const referenceTemp = getReferenceTemperature();

  if (!Number.isFinite(sampleTemp) || !Number.isFinite(referenceTemp) || sampleTemp < 0 || sampleTemp > 40) {
    setConversionError("样品温度和校准温度建议填写在 0°C 到 40°C 之间。");
    return;
  }

  const isSgToSalinity = elements.conversionMode.value === "sg-to-salinity";

  if (isSgToSalinity) {
    const measuredSg = parseNumber(elements.specificGravity);
    if (!Number.isFinite(measuredSg) || measuredSg < 0.98 || measuredSg > 1.08) {
      setConversionError("比重建议填写在 0.9800 到 1.0800 之间。");
      return;
    }

    let correctedSg = measuredSg;
    let reportMessage = "";

    if (elements.useCalibrationReport.checked) {
      const table = getCalibrationTable();
      if (table.length === 0) {
        setConversionError("已启用校准报告修正，但表格里没有有效数据。");
        return;
      }

      const calibration = interpolateCalibration(measuredSg, table);
      if (!calibration) {
        setConversionError("无法根据校准报告插值修正当前比重。");
        return;
      }

      correctedSg = measuredSg + calibration.correction;
      const uncertaintyText = Number.isFinite(calibration.uncertainty)
        ? `，不确定度约 ±${formatNumber(calibration.uncertainty, 4)}`
        : "";
      reportMessage = `报告修正：${formatNumber(measuredSg, 4)} + ${formatNumber(calibration.correction, 4)} = ${formatNumber(correctedSg, 4)}${uncertaintyText}。`;
    }

    const salinity = salinityFromSg(correctedSg, sampleTemp, referenceTemp);
    const density = teosDensityFromSalinity(salinity, sampleTemp);
    const matchedSg = sgFromSalinity(salinity, sampleTemp, referenceTemp);

    elements.conversionPrimary.textContent = `${formatNumber(salinity, 2)} ppt`;
    elements.conversionSecondary.textContent = "对应校正后海水盐度";
    elements.correctedSpecificGravityLabel.textContent = elements.useCalibrationReport.checked ? "报告修正后比重" : "参与换算的比重";
    elements.correctedSpecificGravity.textContent = formatNumber(correctedSg, 4);
    elements.correctedSpecificGravityDescription.textContent = elements.useCalibrationReport.checked
      ? `由测得比重修正后得到；反算校验值 ${formatNumber(matchedSg, 4)}`
      : "即本次盐度换算实际使用的比重";
    elements.sampleDensity.textContent = `${formatNumber(density, 2)} kg/m³`;
    elements.conversionNote.textContent = `按 ${formatTemperature(sampleTemp)}°C 水样与 ${formatTemperature(referenceTemp)}°C 比重计校准温度换算。${reportMessage}`;
    return;
  }

  const salinity = parseNumber(elements.salinityInput);
  if (!Number.isFinite(salinity) || salinity < 0 || salinity > 60) {
    setConversionError("盐度建议填写在 0 到 60 ppt 之间。");
    return;
  }

  const sg = sgFromSalinity(salinity, sampleTemp, referenceTemp);
  const density = teosDensityFromSalinity(salinity, sampleTemp);

  elements.conversionPrimary.textContent = formatNumber(sg, 4);
  elements.conversionSecondary.textContent = "对应校正后比重";
  elements.correctedSpecificGravityLabel.textContent = "对应比重";
  elements.correctedSpecificGravity.textContent = formatNumber(sg, 4);
  elements.correctedSpecificGravityDescription.textContent = "由盐度和温度条件直接换算得到";
  elements.sampleDensity.textContent = `${formatNumber(density, 2)} kg/m³`;
  elements.conversionNote.textContent = `在 ${formatTemperature(sampleTemp)}°C 水样条件下，相当于 ${formatTemperature(referenceTemp)}°C 校准比重计的读数。`;
}

function addCalibrationRow() {
  const row = document.createElement("tr");
  row.innerHTML = `
    <td><input class="report-input nominal" type="number" step="0.0001" value=""></td>
    <td><input class="report-input correction" type="number" step="0.0001" value=""></td>
    <td><input class="report-input uncertainty" type="number" step="0.0001" value=""></td>
  `;
  elements.calibrationRows.appendChild(row);
}

function removeCalibrationRow() {
  const rows = elements.calibrationRows.querySelectorAll("tr");
  if (rows.length > 1) {
    rows[rows.length - 1].remove();
  }
}

function populateCalibrationTable(rows) {
  elements.calibrationRows.innerHTML = "";
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input class="report-input nominal" type="number" step="0.0001" value="${Number.isFinite(row.nominal) ? row.nominal : ""}"></td>
      <td><input class="report-input correction" type="number" step="0.0001" value="${Number.isFinite(row.correction) ? row.correction : ""}"></td>
      <td><input class="report-input uncertainty" type="number" step="0.0001" value="${Number.isFinite(row.uncertainty) ? row.uncertainty : ""}"></td>
    `;
    elements.calibrationRows.appendChild(tr);
  });

  if (rows.length === 0) {
    addCalibrationRow();
  }
}

function exportCalibrationReport() {
  const payload = {
    exportedAt: new Date().toISOString(),
    referenceTemperaturePreset: elements.referenceTemperaturePreset.value,
    referenceTemperatureCustom: elements.referenceTemperatureCustom.value,
    rows: getCalibrationTable(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hydrometer-calibration-report.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function importCalibrationReportFile(file) {
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result ?? "");
      let rows = [];
      let preset = elements.referenceTemperaturePreset.value;
      let custom = elements.referenceTemperatureCustom.value;

      if (file.name.toLowerCase().endsWith(".csv")) {
        rows = text
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(1)
          .map((line) => {
            const [nominal, correction, uncertainty] = line.split(",").map((item) => Number.parseFloat(item.trim()));
            return { nominal, correction, uncertainty };
          });
      } else {
        const parsed = JSON.parse(text);
        rows = Array.isArray(parsed.rows) ? parsed.rows : [];
        if (typeof parsed.referenceTemperaturePreset === "string") {
          preset = parsed.referenceTemperaturePreset;
        }
        if (parsed.referenceTemperatureCustom !== undefined) {
          custom = String(parsed.referenceTemperatureCustom);
        }
      }

      elements.referenceTemperaturePreset.value = ["17.5", "20", "25", "custom"].includes(preset) ? preset : "custom";
      elements.referenceTemperatureCustom.value = custom;
      populateCalibrationTable(rows);
      elements.reportNote.textContent = "校准报告已导入，可继续修改后参与换算。";
      updateAll();
    } catch (error) {
      elements.reportNote.textContent = `导入失败：${error instanceof Error ? error.message : "文件格式无法识别"}`;
    }
  };

  reader.readAsText(file);
}

function saveCalibrationReportState() {
  const payload = {
    useCalibrationReport: elements.useCalibrationReport.checked,
    referenceTemperaturePreset: elements.referenceTemperaturePreset.value,
    referenceTemperatureCustom: elements.referenceTemperatureCustom.value,
    hasAutoOpenedReportPanel,
    rows: getCalibrationTable(),
  };

  try {
    window.localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    elements.reportNote.textContent = "浏览器本地缓存写入失败，可能是存储空间或权限限制。";
  }
}

function loadCalibrationReportState() {
  try {
    const raw = window.localStorage.getItem(CALIBRATION_STORAGE_KEY);
    if (!raw) {
      return;
    }

    const parsed = JSON.parse(raw);
    if (typeof parsed.useCalibrationReport === "boolean") {
      elements.useCalibrationReport.checked = parsed.useCalibrationReport;
    }
    if (typeof parsed.referenceTemperaturePreset === "string") {
      elements.referenceTemperaturePreset.value = ["17.5", "20", "25", "custom"].includes(parsed.referenceTemperaturePreset)
        ? parsed.referenceTemperaturePreset
        : "custom";
    }
    if (parsed.referenceTemperatureCustom !== undefined) {
      elements.referenceTemperatureCustom.value = String(parsed.referenceTemperatureCustom);
    }
    if (typeof parsed.hasAutoOpenedReportPanel === "boolean") {
      hasAutoOpenedReportPanel = parsed.hasAutoOpenedReportPanel;
    }
    if (Array.isArray(parsed.rows)) {
      populateCalibrationTable(parsed.rows);
    }
    elements.reportNote.textContent = "已从浏览器缓存恢复上次的校准报告设置。";
  } catch {
    elements.reportNote.textContent = "浏览器缓存中的校准报告读取失败，已忽略旧缓存。";
  }
}

function setAdjustmentError(message) {
  elements.adjustmentAmount.textContent = "无法计算";
  elements.adjustmentSummary.textContent = message;
  elements.finalVolume.textContent = "--";
  elements.finalVolumeText.textContent = "请检查输入条件。";
  elements.adjustmentNote.textContent = "目标盐度需要落在当前水体与补加/换入水体盐度之间。";
}

function updateAdjustmentLabels() {
  const unit = elements.volumeUnit.value;
  const mode = elements.adjustmentMode.value;
  elements.volumeHint.textContent = `按当前系统总水量填写，单位为 ${unit}`;
  const usesLiquidSource = mode !== "solid";
  elements.adjustmentSalinityField.classList.toggle("hidden", !usesLiquidSource);

  if (mode === "add") {
    elements.adjustmentSalinityLabel.textContent = "补加水盐度数值 (显示按 ppt)";
    elements.adjustmentHint.textContent = "淡水填 0，高盐水应高于目标盐度";
    return;
  }

  if (mode === "replace") {
    elements.adjustmentSalinityLabel.textContent = "换入新水盐度数值 (显示按 ppt)";
    elements.adjustmentHint.textContent = "换入新水的盐度应位于当前值另一侧";
  }
}

function updateAdjustment() {
  updateAdjustmentLabels();

  const unit = elements.volumeUnit.value;
  const volume = parseNumber(elements.tankVolume);
  const current = parseNumber(elements.currentSalinity);
  const target = parseNumber(elements.targetSalinity);
  const source = parseNumber(elements.adjustmentSalinity);
  const mode = elements.adjustmentMode.value;
  const tempC = parseNumber(elements.sampleTemperature);

  if (
    !Number.isFinite(volume) ||
    !Number.isFinite(current) ||
    !Number.isFinite(target) ||
    volume <= 0 ||
    current < 0 ||
    target < 0
  ) {
    setAdjustmentError("请输入有效的体积和盐度数值。");
    return;
  }

  if (mode !== "solid" && (!Number.isFinite(source) || source < 0)) {
    setAdjustmentError("请输入有效的补加水或换入新水盐度。");
    return;
  }

  if (Math.abs(target - current) < 1e-9) {
    elements.adjustmentAmount.textContent = `0.00 ${unit}`;
    elements.adjustmentSummary.textContent = "当前盐度已经等于目标值";
    elements.finalVolume.textContent = `${formatNumber(volume, 2)} ${unit}`;
    elements.finalVolumeText.textContent = "无需额外调整";
    elements.adjustmentNote.textContent = "建议继续通过日常补水或换水维持稳定。";
    return;
  }

  if (mode === "solid") {
    if (!Number.isFinite(tempC) || tempC < 0 || tempC > 40) {
      setAdjustmentError("加入固体盐时需要有效的水样温度用于估算当前水体质量。");
      return;
    }

    if (target <= current) {
      setAdjustmentError("加入固体盐只能提高盐度；若要降盐度，请改用补淡水或换水。");
      return;
    }

    if (target >= 1000) {
      setAdjustmentError("目标盐度必须低于 1000 ppt。");
      return;
    }

    const volumeLiters = unit === "gal" ? volume * 3.785411784 : volume;
    const density = teosDensityFromSalinity(current, tempC);
    const systemMassKg = (density * volumeLiters) / 1000;
    const addedSaltKg = (systemMassKg * (target - current)) / (1000 - target);
    const addedSaltGrams = addedSaltKg * 1000;

    if (!Number.isFinite(addedSaltKg) || addedSaltKg < 0) {
      setAdjustmentError("当前条件下无法计算需要加入的固体盐质量。");
      return;
    }

    elements.adjustmentAmount.textContent =
      addedSaltGrams >= 1000
        ? `${formatNumber(addedSaltKg, 3)} kg`
        : `${formatNumber(addedSaltGrams, 1)} g`;
    elements.adjustmentSummary.textContent = "按当前水体质量估算需要加入的固体盐";
    elements.finalVolume.textContent = `${formatNumber(volume, 2)} ${unit}`;
    elements.finalVolumeText.textContent = "固体盐模式下未估算溶解后的体积微小变化";
    elements.adjustmentNote.textContent = `按 ${formatTemperature(tempC)}°C、当前海水密度约 ${formatNumber(density, 2)} kg/m³ 估算。若固体盐不是 100% 纯盐，请按产品纯度折算。`;
    return;
  }

  const denominator = source - target;

  if (mode === "add") {
    if (Math.abs(denominator) < 1e-9) {
      setAdjustmentError("补加水盐度不能与目标盐度相同。");
      return;
    }

    const amount = (volume * (target - current)) / denominator;
    if (!Number.isFinite(amount) || amount < 0) {
      setAdjustmentError("补加水盐度不足以把系统调整到目标值。");
      return;
    }

    const finalVolume = volume + amount;
    elements.adjustmentAmount.textContent = `${formatNumber(amount, 2)} ${unit}`;
    elements.adjustmentSummary.textContent =
      source === 0
        ? "向系统补加淡水以降低盐度"
        : "向系统补加指定盐度的新水以达到目标";
    elements.finalVolume.textContent = `${formatNumber(finalVolume, 2)} ${unit}`;
    elements.finalVolumeText.textContent = "直接补加模式下总体积会增加";
    elements.adjustmentNote.textContent = "如果是实际鱼缸操作，注意预留溢流和液位空间。";
    return;
  }

  const replaceDenominator = source - current;
  if (Math.abs(replaceDenominator) < 1e-9) {
    setAdjustmentError("换入新水盐度不能与当前盐度相同。");
    return;
  }

  const amount = (volume * (target - current)) / replaceDenominator;
  if (!Number.isFinite(amount) || amount < 0 || amount > volume) {
    setAdjustmentError("当前条件下无法通过一次等体积换水达到目标值。");
    return;
  }

  elements.adjustmentAmount.textContent = `${formatNumber(amount, 2)} ${unit}`;
  elements.adjustmentSummary.textContent = `先换出 ${formatNumber(amount, 2)} ${unit}，再换入相同体积的新水`;
  elements.finalVolume.textContent = `${formatNumber(volume, 2)} ${unit}`;
  elements.finalVolumeText.textContent = "等体积换水模式下总体积保持不变";
  elements.adjustmentNote.textContent = "大幅修正时建议分多次换水，避免生物应激。";
}

function updateAll() {
  updateConversion();
  updateAdjustment();
}

[
  elements.conversionMode,
  elements.specificGravity,
  elements.salinityInput,
  elements.sampleTemperature,
  elements.referenceTemperaturePreset,
  elements.referenceTemperatureCustom,
  elements.volumeUnit,
  elements.tankVolume,
  elements.currentSalinity,
  elements.targetSalinity,
  elements.adjustmentMode,
  elements.adjustmentSalinity,
].forEach((element) => {
  element.addEventListener("input", () => {
    updateAll();
    saveCalibrationReportState();
  });
  element.addEventListener("change", () => {
    updateAll();
    saveCalibrationReportState();
  });
});

elements.addCalibrationRow.addEventListener("click", () => {
  addCalibrationRow();
  updateAll();
  saveCalibrationReportState();
});

elements.removeCalibrationRow.addEventListener("click", () => {
  removeCalibrationRow();
  updateAll();
  saveCalibrationReportState();
});

elements.exportCalibrationReport.addEventListener("click", exportCalibrationReport);
elements.importCalibrationReport.addEventListener("click", () => {
  elements.importCalibrationFile.click();
});
elements.useCalibrationReport.addEventListener("input", () => {
  const shouldEnable = elements.useCalibrationReport.checked;
  const shouldAutoOpen = shouldEnable && !hasAutoOpenedReportPanel;
  if (shouldAutoOpen) {
    hasAutoOpenedReportPanel = true;
  }
  setCalibrationEnabled(shouldEnable, { openPanel: shouldAutoOpen });
});
elements.useCalibrationReport.addEventListener("change", () => {
  const shouldEnable = elements.useCalibrationReport.checked;
  const shouldAutoOpen = shouldEnable && !hasAutoOpenedReportPanel;
  if (shouldAutoOpen) {
    hasAutoOpenedReportPanel = true;
  }
  setCalibrationEnabled(shouldEnable, { openPanel: shouldAutoOpen });
});
elements.manageReportPanel.addEventListener("click", () => {
  openReportPanel();
});
elements.reportPanelToggle.addEventListener("input", () => {
  setCalibrationEnabled(elements.reportPanelToggle.checked, { openPanel: elements.reportPanelToggle.checked });
});
elements.closeReportPanelButton.addEventListener("click", () => {
  closeReportPanel();
});
elements.importCalibrationFile.addEventListener("change", (event) => {
  const [file] = event.target.files;
  importCalibrationReportFile(file);
  event.target.value = "";
  saveCalibrationReportState();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isReportPanelOpen) {
    closeReportPanel();
  }
});
document.addEventListener("pointerdown", handleOutsideReportPanelPointerDown, true);
document.addEventListener(
  "wheel",
  (event) => {
    if (document.activeElement instanceof HTMLInputElement && document.activeElement.type === "number") {
      document.activeElement.blur();
      event.preventDefault();
    }
  },
  { passive: false }
);

elements.calibrationRows.addEventListener("input", () => {
  updateAll();
  saveCalibrationReportState();
});
elements.calibrationRows.addEventListener("change", () => {
  updateAll();
  saveCalibrationReportState();
});

loadCalibrationReportState();
updateAll();
