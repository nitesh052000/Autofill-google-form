(() => {
  if (window.__jobFiller) return;
  window.__jobFiller = true;

  let sequence = 0;
  const visible = element => Boolean(element && (element.offsetWidth || element.offsetHeight || element.getClientRects().length));
  const text = element => (element?.innerText || element?.textContent || "").trim().replace(/\s+/g, " ");

  function fieldLabel(element) {
    if (element.labels?.[0]) return text(element.labels[0]);
    const ids = element.getAttribute("aria-labelledby");
    if (ids) return ids.split(/\s+/).map(id => text(document.getElementById(id))).join(" ");
    if (element.closest("label")) return text(element.closest("label"));
    const container = element.closest("[role=group], fieldset, .field, .form-group, div");
    return text(container?.querySelector("label, legend, [data-automation-id*='label']")) || element.getAttribute("aria-label") || "";
  }

  function questionLabel(radios) {
    const container = radios[0].closest("fieldset, [role=radiogroup]") || radios[0].parentElement?.parentElement;
    return text(container?.querySelector("legend, h1, h2, h3, h4, h5, h6, [data-automation-id*='label']")) || container?.getAttribute("aria-label") || "";
  }

  function scanFields() {
    const normalFields = [...document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=radio]):not([type=checkbox]), textarea, select")]
      // Upload widgets often hide their native file input behind a visible button/drop zone.
      .filter(element => element.type === "file" || visible(element))
      .map(element => {
        const id = `job-fill-${++sequence}`;
        element.dataset.jobFillId = id;
        return {
          id,
          control: element.type === "file" ? "file" : element.tagName === "SELECT" ? "select" : "text",
          label: fieldLabel(element),
          name: element.name || "",
          placeholder: element.placeholder || "",
          accept: element.accept || ""
        };
      });

    const groups = new Map();
    [...document.querySelectorAll("input[type=radio]")].filter(visible).forEach(radio => {
      const key = radio.name || `anonymous-${++sequence}`;
      groups.set(key, [...(groups.get(key) || []), radio]);
    });
    const radioQuestions = [...groups.values()].map(radios => {
      const id = `job-fill-radio-${++sequence}`;
      radios.forEach(radio => radio.dataset.jobFillQuestionId = id);
      return {
        id,
        control: "radio",
        label: questionLabel(radios),
        name: radios[0].name || "",
        placeholder: "",
        choices: radios.map(radio => ({ value: fieldLabel(radio), radioId: radio.id || "" })).filter(choice => choice.value)
      };
    }).filter(question => question.choices.length > 0);

    return [...normalFields, ...radioQuestions];
  }

  function setTextValue(element, value) {
    const textValue = value === null || value === undefined ? "" : String(value);
    const monthDate = element.tagName === "INPUT" && element.type === "month"
      ? textValue.match(/^(\d{4,}-(?:0[1-9]|1[0-2]))-\d{2}$/)
      : null;
    const normalizedValue = monthDate ? monthDate[1] : textValue;
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    setter ? setter.call(element, normalizedValue) : element.value = normalizedValue;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.dispatchEvent(new Event("blur", { bubbles: true }));
    return element.value === normalizedValue;
  }

  async function setFileValue(element, file) {
    if (!file?.data || !file.name) return false;
    const response = await fetch(file.data);
    const blob = await response.blob();
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], file.name, { type: file.type || blob.type, lastModified: file.lastModified || Date.now() }));
    element.files = transfer.files;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  async function fillFields(answers) {
    let filled = 0;
    let skipped = 0;
    for (const answer of answers) {
      if (answer.control === "radio") {
        const radio = [...document.querySelectorAll(`[data-job-fill-question-id="${CSS.escape(answer.id)}"]`)]
          .find(element => fieldLabel(element).trim().toLowerCase() === answer.value.trim().toLowerCase());
        if (radio && !radio.disabled) { radio.click(); filled++; } else skipped++;
        continue;
      }
      const element = document.querySelector(`[data-job-fill-id="${CSS.escape(answer.id)}"]`);
      if (!element || (answer.control !== "file" && !visible(element)) || element.disabled || element.readOnly) { skipped++; continue; }
      if (answer.control === "file") {
        try { if (await setFileValue(element, answer.file)) filled++; else skipped++; } catch { skipped++; }
        continue;
      }
      if (element.tagName === "SELECT") {
        const option = [...element.options].find(item => item.text.trim().toLowerCase() === answer.value.trim().toLowerCase());
        if (!option) { skipped++; continue; }
        element.value = option.value;
        element.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (setTextValue(element, answer.value)) filled++;
      else skipped++;
    }
    return { filled, skipped };
  }

  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.type === "SCAN_FIELDS") respond(scanFields());
    if (message.type === "FILL_FIELDS") {
      fillFields(message.answers || []).then(respond);
      return true;
    }
  });
})();
