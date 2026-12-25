let suggestions = [];
const scanButton = document.querySelector("#scan");
const applyButton = document.querySelector("#apply");
const aiButton = document.querySelector("#ai");
const results = document.querySelector("#results");
const status = document.querySelector("#status");

async function requestBackground(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) throw new Error(response?.error || "The extension request failed.");
  return response.data;
}

function render() {
  results.textContent = "";
  suggestions.forEach(item => {
    const card = document.createElement("div");
    const check = document.createElement("input");
    const label = document.createElement("label");
    card.className = "answer";
    check.type = "checkbox";
    check.checked = item.selected;
    label.append(check, ` ${item.label || "Unlabelled field"}`);
    check.onchange = () => item.selected = check.checked;
    let input;
    if (item.control === "radio") {
      input = document.createElement("select");
      input.add(new Option("Choose an option", ""));
      (item.choices || []).forEach(choice => input.add(new Option(choice.value, choice.value)));
      input.value = item.value || "";
      input.onchange = () => {
        item.value = input.value;
        item.selected = Boolean(item.value);
        check.checked = item.selected;
      };
    } else if (item.control === "file") {
      input = document.createElement("input");
      input.type = "text";
      input.readOnly = true;
      input.value = item.file ? `Profile resume: ${item.file.name}` : "No resume saved in profile";
      input.title = item.file
        ? "This file will be attached when you choose Fill selected answers."
        : "Add a resume in Edit my profile.";
    } else {
      input = document.createElement("input");
      input.type = "text";
      input.value = item.value;
      input.oninput = () => item.value = input.value;
    }
    card.append(label, input);
    if (item.aiEvidence) {
      const evidence = document.createElement("p");
      evidence.className = "evidence";
      evidence.textContent = `AI evidence: ${item.aiEvidence}`;
      card.append(evidence);
    }
    results.append(card);
  });
  results.classList.toggle("hidden", !suggestions.length);
  applyButton.classList.toggle("hidden", !suggestions.length);
  aiButton.classList.toggle("hidden", !suggestions.length);
}

scanButton.onclick = async () => {
  status.textContent = "Scanning fields...";
  scanButton.disabled = true;
  try {
    suggestions = await requestBackground({ type: "SCAN_FORM" });
    render();
    const direct = suggestions.filter(item => item.value || (item.control === "file" && item.file)).length;
    const radios = suggestions.filter(item => item.control === "radio").length;
    status.textContent = `${direct} profile matches ready.${radios ? ` ${radios} choice question(s) need review.` : ""}`;
  } catch (error) {
    status.textContent = error.message || "Could not scan this page.";
  } finally {
    scanButton.disabled = false;
  }
};

applyButton.onclick = async () => {
  applyButton.disabled = true;
  try {
    const answers = suggestions.filter(item =>
      item.selected && (item.control === "file" ? item.file : item.value.trim())
    );
    const result = await requestBackground({ type: "FILL_SELECTED", answers });
    status.textContent = `Filled ${result.filled} field(s). ${result.skipped ? `${result.skipped} skipped.` : ""}`;
  } catch (error) {
    status.textContent = error.message || "Could not fill fields.";
  } finally {
    applyButton.disabled = false;
  }
};

aiButton.onclick = async () => {
  aiButton.disabled = true;
  status.textContent = "Requesting grounded AI suggestions...";
  try {
    const answers = await requestBackground({
      type: "GET_AI_SUGGESTIONS",
      questions: suggestions
    });
    for (const answer of answers) {
      const field = suggestions.find(item => item.id === answer.id);
      if (!field) continue;
      field.value = answer.answer;
      field.selected = true;
      field.aiEvidence = answer.evidence;
    }
    render();
    status.textContent = "AI suggestions added. Review every answer before filling.";
  } catch (error) {
    status.textContent = error.message || "Could not get AI suggestions.";
  } finally {
    aiButton.disabled = false;
  }
};
